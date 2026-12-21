mod updater;

use serde::{Deserialize, Serialize};
use std::{
    fs, io,
    path::{Path, PathBuf},
    process::Command,
};
use tauri::{AppHandle, Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tempfile::NamedTempFile;

const IMAGES: &[&str] = &["jpg", "jpeg", "png", "webp", "gif"];
const AUDIO: &[&str] = &["mp3", "m4a", "wav", "ogg"];
struct DataDir(PathBuf);
type Root<'a> = State<'a, DataDir>;
type Response<T> = Result<T, String>;

fn data_dir() -> io::Result<PathBuf> {
    if cfg!(debug_assertions) {
        Ok(Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .join("runtime_data"))
    } else {
        Ok(std::env::current_exe()?
            .parent()
            .ok_or(io::ErrorKind::NotFound)?
            .to_owned())
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(default, rename_all = "camelCase")]
struct Friend {
    #[serde(default, skip_serializing_if = "String::is_empty")]
    id: String,
    name: String,
    active: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    avatar: Option<String>,
}

impl Default for Friend {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            active: true,
            avatar: None,
        }
    }
}

fn default_mode() -> String {
    "classic".into()
}

fn default_series() -> u8 {
    1
}

#[derive(Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct AppConfig {
    roster: Vec<Friend>,
    pairs: usize,
    gift_pairs: usize,
    timer: u32,
    special: bool,
    reveal: u32,
    music_mode: String,
    volume: u8,
    sfx: bool,
    sfx_volume: u8,
    voice: String,
    #[serde(default = "default_mode")]
    mode: String,
    #[serde(default = "default_series")]
    series: u8,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            roster: (1..=2)
                .map(|i| Friend {
                    id: format!("player-{i}"),
                    name: format!("Player {i}"),
                    active: true,
                    avatar: None,
                })
                .collect(),
            pairs: 12,
            gift_pairs: 1,
            timer: 20,
            special: true,
            reveal: 2,
            music_mode: "carols".into(),
            volume: 35,
            sfx: true,
            sfx_volume: 70,
            voice: String::new(),
            mode: default_mode(),
            series: default_series(),
        }
    }
}

fn error(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command]
fn load_config(root: Root<'_>) -> Response<AppConfig> {
    match fs::read(root.0.join("config.json")) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(error),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(AppConfig::default()),
        Err(e) => Err(error(e)),
    }
}

#[tauri::command]
fn save_config(root: Root<'_>, config: AppConfig) -> Response<()> {
    let mut temp = NamedTempFile::new_in(&root.0).map_err(error)?;
    serde_json::to_writer_pretty(&mut temp, &config).map_err(error)?;
    temp.persist(root.0.join("config.json")).map_err(error)?;
    Ok(())
}

#[derive(Serialize, Debug, PartialEq, Eq)]
struct MediaFile {
    filename: String,
    path: PathBuf,
}

fn extension(path: &Path) -> String {
    path.extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
}

fn media_dir(root: &Path, folder: &str) -> io::Result<PathBuf> {
    let dir = root.join(folder);
    fs::create_dir_all(&dir)?;
    let meta = fs::symlink_metadata(&dir)?;
    if !meta.is_dir()
        || meta.is_symlink()
        || dir.canonicalize()?.parent() != Some(root.canonicalize()?.as_path())
    {
        return Err(io::Error::other("Expected a local media directory"));
    }
    Ok(dir)
}

fn scan(dir: &Path, types: &[&str]) -> io::Result<Vec<MediaFile>> {
    let mut items = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if entry.file_type()?.is_file() && types.contains(&extension(&path).as_str()) {
            if let Ok(filename) = entry.file_name().into_string() {
                items.push(MediaFile { filename, path });
            }
        }
    }
    items.sort_by(|a, b| natord::compare_ignore_case(&a.filename, &b.filename));
    Ok(items)
}

fn stage(path: &Path, dir: &Path, types: &[&str]) -> io::Result<NamedTempFile> {
    if !path.is_file() || !types.contains(&extension(path).as_str()) {
        return Err(io::Error::other("Unsupported media file"));
    }
    let mut temp = NamedTempFile::new_in(dir)?;
    io::copy(&mut fs::File::open(path)?, &mut temp)?;
    Ok(temp)
}

fn copy_unique(path: &Path, dir: &Path, types: &[&str]) -> io::Result<MediaFile> {
    let mut temp = stage(path, dir, types)?;
    let stem = path
        .file_stem()
        .ok_or_else(|| io::Error::other("Missing filename"))?
        .to_string_lossy();
    let initial_name = path
        .file_name()
        .ok_or_else(|| io::Error::other("Missing filename"))?
        .to_string_lossy()
        .into_owned();
    let mut filename = initial_name;
    let mut dest = dir.join(&filename);
    for i in 2.. {
        match temp.persist_noclobber(&dest) {
            Ok(_) => return Ok(MediaFile { filename, path: dest }),
            Err(e) if e.error.kind() == io::ErrorKind::AlreadyExists => {
                temp = e.file;
                filename = format!("{stem} ({i}).{}", extension(path));
                dest = dir.join(&filename);
            }
            Err(e) => return Err(e.error),
        }
    }
    unreachable!()
}

fn pick(window: &WebviewWindow, dir: &Path, types: &[&str]) -> Response<Vec<MediaFile>> {
    let picker = window
        .dialog()
        .file()
        .set_parent(window)
        .add_filter("Media", types);
    for file in picker.blocking_pick_files().unwrap_or_default() {
        copy_unique(&file.into_path().map_err(error)?, dir, types).map_err(error)?;
    }
    scan(dir, types).map_err(error)
}

fn clear(items: Vec<MediaFile>) -> Response<()> {
    for item in items {
        fs::remove_file(item.path).map_err(error)?;
    }
    Ok(())
}

fn copy_photo_to_avatar_in(root: &Path, filename: &str) -> Response<MediaFile> {
    let photos_dir = media_dir(root, "photos").map_err(error)?;
    let avatars_dir = media_dir(root, "avatars").map_err(error)?;
    // Only copy a file returned by our own non-recursive photos listing.
    let item = scan(&photos_dir, IMAGES)
        .map_err(error)?
        .into_iter()
        .find(|p| p.filename == filename)
        .ok_or("Unknown photo")?;
    copy_unique(&item.path, &avatars_dir, IMAGES).map_err(error)
}

fn delete_avatar_in(root: &Path, filename: &str) -> Response<()> {
    let avatars_dir = media_dir(root, "avatars").map_err(error)?;
    // Only ever delete a path returned by our own non-recursive avatars listing.
    let item = scan(&avatars_dir, IMAGES)
        .map_err(error)?
        .into_iter()
        .find(|p| p.filename == filename)
        .ok_or("Unknown avatar")?;
    fs::remove_file(item.path).map_err(error)
}

#[tauri::command]
fn list_photos(root: Root<'_>) -> Response<Vec<MediaFile>> {
    scan(&media_dir(&root.0, "photos").map_err(error)?, IMAGES).map_err(error)
}

#[tauri::command]
async fn import_photos(window: WebviewWindow, root: Root<'_>) -> Response<Vec<MediaFile>> {
    pick(
        &window,
        &media_dir(&root.0, "photos").map_err(error)?,
        IMAGES,
    )
}

#[tauri::command]
fn delete_photo(root: Root<'_>, filename: String) -> Response<()> {
    // Only ever delete a path returned by our own non-recursive directory listing.
    let item = list_photos(root)?
        .into_iter()
        .find(|p| p.filename == filename)
        .ok_or("Unknown photo")?;
    fs::remove_file(item.path).map_err(error)
}

#[tauri::command]
fn clear_photos(root: Root<'_>) -> Response<()> {
    clear(list_photos(root)?)
}

#[tauri::command]
fn list_avatars(root: Root<'_>) -> Response<Vec<MediaFile>> {
    scan(&media_dir(&root.0, "avatars").map_err(error)?, IMAGES).map_err(error)
}

#[tauri::command]
async fn import_avatar(window: WebviewWindow, root: Root<'_>) -> Response<Option<MediaFile>> {
    let dir = media_dir(&root.0, "avatars").map_err(error)?;
    let picker = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("Portrait image", IMAGES);
    if let Some(file) = picker.blocking_pick_file() {
        let copied = copy_unique(&file.into_path().map_err(error)?, &dir, IMAGES).map_err(error)?;
        return Ok(Some(copied));
    }
    Ok(None)
}

#[tauri::command]
fn copy_photo_to_avatar(root: Root<'_>, filename: String) -> Response<MediaFile> {
    copy_photo_to_avatar_in(&root.0, &filename)
}

#[tauri::command]
fn delete_avatar(root: Root<'_>, filename: String) -> Response<()> {
    delete_avatar_in(&root.0, &filename)
}

#[tauri::command]
fn list_music(root: Root<'_>) -> Response<Vec<MediaFile>> {
    scan(&media_dir(&root.0, "music").map_err(error)?, AUDIO).map_err(error)
}

#[tauri::command]
async fn import_music(window: WebviewWindow, root: Root<'_>) -> Response<Vec<MediaFile>> {
    pick(&window, &media_dir(&root.0, "music").map_err(error)?, AUDIO)
}

#[tauri::command]
fn clear_music(root: Root<'_>) -> Response<()> {
    clear(list_music(root)?)
}

fn recordings(dir: &Path) -> Response<Vec<MediaFile>> {
    let mut files = scan(dir, AUDIO).map_err(error)?;
    files.retain(|file| {
        file.path
            .file_stem()
            .is_some_and(|s| s.eq_ignore_ascii_case("santa"))
    });
    Ok(files)
}

#[tauri::command]
fn get_santa_audio(root: Root<'_>) -> Response<Option<MediaFile>> {
    Ok(recordings(&media_dir(&root.0, "audio").map_err(error)?)?
        .into_iter()
        .next())
}

#[tauri::command]
async fn import_santa_audio(window: WebviewWindow, root: Root<'_>) -> Response<Option<MediaFile>> {
    let dir = media_dir(&root.0, "audio").map_err(error)?;
    let picker = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("Santa recording", AUDIO);
    if let Some(file) = picker.blocking_pick_file() {
        let path = file.into_path().map_err(error)?;
        let ext = extension(&path);
        let mut old = recordings(&dir)?;
        let temp = stage(&path, &dir, AUDIO).map_err(error)?;
        temp.persist(dir.join(format!("santa.{ext}")))
            .map_err(error)?;
        old.retain(|file| extension(&file.path) != ext);
        clear(old)?;
    }
    get_santa_audio(root)
}

#[tauri::command]
fn clear_santa_audio(root: Root<'_>) -> Response<()> {
    clear(recordings(&media_dir(&root.0, "audio").map_err(error)?)?)
}

#[tauri::command]
fn open_data_folder(root: Root<'_>) -> Response<()> {
    Command::new("explorer.exe")
        .arg(&root.0)
        .spawn()
        .map_err(error)?;
    Ok(())
}

#[tauri::command]
fn get_app_version() -> String {
    updater::CURRENT_VERSION.to_string()
}

#[tauri::command]
async fn check_for_update(token: Option<String>) -> Response<updater::UpdateInfo> {
    tauri::async_runtime::spawn_blocking(move || updater::fetch_latest_release(token))
        .await
        .map_err(error)?
}

#[tauri::command]
async fn install_update(
    app: AppHandle,
    asset_url: String,
    token: Option<String>,
) -> Response<()> {
    tauri::async_runtime::spawn_blocking(move || {
        updater::download_and_install(&app, &asset_url, token)
    })
    .await
    .map_err(error)?
}

#[tauri::command]
fn exit_app(app: AppHandle) {
    app.exit(0)
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if let Ok(exe) = std::env::current_exe() {
                updater::cleanup_old_executable(&exe);
            }
            let dir = data_dir()?;
            for folder in ["photos", "avatars", "music", "audio"] {
                media_dir(&dir, folder)?;
            }
            app.asset_protocol_scope().allow_directory(&dir, true)?;
            app.manage(DataDir(dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_config,
            save_config,
            list_photos,
            import_photos,
            delete_photo,
            clear_photos,
            list_avatars,
            import_avatar,
            copy_photo_to_avatar,
            delete_avatar,
            list_music,
            import_music,
            clear_music,
            get_santa_audio,
            import_santa_audio,
            clear_santa_audio,
            open_data_folder,
            get_app_version,
            check_for_update,
            install_update,
            exit_app
        ])
        .run(tauri::generate_context!())
        .expect("Unable to launch Reindeer Games");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_defaults_and_partial_files() {
        let config: AppConfig = serde_json::from_str(r#"{"timer": 0}"#).unwrap();
        let json = serde_json::to_value(config).unwrap();
        assert_eq!(json["timer"], 0);
        assert_eq!(json["musicMode"], "carols");
        assert_eq!(json["roster"][1]["active"], true);
        assert_eq!(json["volume"], 35);
        assert_eq!(json["sfxVolume"], 70);
        assert_eq!(json["mode"], "classic");
        assert_eq!(json["series"], 1);
        assert_eq!(json["giftPairs"], 1);
    }

    #[test]
    fn party_present_pairs_round_trip() {
        let raw = r#"{"mode":"party","pairs":12,"giftPairs":4}"#;
        let config: AppConfig = serde_json::from_str(raw).unwrap();
        assert_eq!(config.gift_pairs, 4);
        let json = serde_json::to_value(config).unwrap();
        assert_eq!(json["giftPairs"], 4);
        assert_eq!(json["pairs"], 12);
    }

    #[test]
    fn effects_volume_round_trips_independently_of_music_and_mute() {
        let raw = r#"{"volume": 25, "sfx": false, "sfxVolume": 55}"#;
        let config: AppConfig = serde_json::from_str(raw).unwrap();
        let json = serde_json::to_value(config).unwrap();
        assert_eq!(json["sfxVolume"], 55);
        assert_eq!(json["sfx"], false);
        assert_eq!(json["volume"], 25);
    }

    #[test]
    fn legacy_roster_upgrades_without_losing_fields() {
        let raw = r#"{
            "roster": [
                {"name": "Alex", "active": true},
                {"name": "Sam", "active": false}
            ],
            "pairs": 8,
            "timer": 15,
            "special": false,
            "reveal": 3,
            "musicMode": "off",
            "volume": 20,
            "sfx": false,
            "voice": "Microsoft Guy"
        }"#;
        let config: AppConfig = serde_json::from_str(raw).unwrap();
        assert_eq!(config.roster.len(), 2);
        assert_eq!(config.roster[0].name, "Alex");
        assert!(config.roster[0].active);
        assert_eq!(config.roster[0].id, "");
        assert_eq!(config.roster[0].avatar, None);
        assert_eq!(config.roster[1].name, "Sam");
        assert!(!config.roster[1].active);
        assert_eq!(config.pairs, 8);
        assert_eq!(config.timer, 15);
        assert_eq!(config.sfx_volume, 70);
        assert!(!config.sfx);
        assert!(!config.special);
        assert_eq!(config.reveal, 3);
        assert_eq!(config.mode, "classic");
        assert_eq!(config.series, 1);
    }

    #[test]
    fn import_preserves_collisions_and_filters_by_extension() -> io::Result<()> {
        let root = tempfile::tempdir()?;
        let dir = media_dir(root.path(), "photos")?;
        let source = root.path().join("face2.JPG");
        fs::write(&source, b"original")?;
        copy_unique(&source, &dir, IMAGES)?;
        fs::write(&source, b"new")?;
        copy_unique(&source, &dir, IMAGES)?;
        fs::write(dir.join("face10.png"), b"ten")?;
        fs::write(dir.join("notes.txt"), b"keep")?;
        assert!(copy_unique(&source, &dir, AUDIO).is_err());
        let photos = scan(&dir, IMAGES)?;
        assert_eq!(photos.len(), 3);
        assert_eq!(photos[2].filename, "face10.png");
        assert_eq!(fs::read(dir.join("face2.JPG"))?, b"original");
        assert_eq!(fs::read(dir.join("face2 (2).jpg"))?, b"new");
        clear(photos).unwrap();
        assert!(dir.join("notes.txt").is_file() && source.is_file());
        Ok(())
    }

    #[test]
    fn avatar_copy_is_independent_and_sanitizes_filenames() -> io::Result<()> {
        let root = tempfile::tempdir()?;
        let photos_dir = media_dir(root.path(), "photos")?;
        let avatars_dir = media_dir(root.path(), "avatars")?;
        let photo = photos_dir.join("alex.png");
        fs::write(&photo, b"photo-bytes")?;

        let first = copy_photo_to_avatar_in(root.path(), "alex.png").unwrap();
        assert_eq!(first.filename, "alex.png");
        let second = copy_photo_to_avatar_in(root.path(), "alex.png").unwrap();
        assert_eq!(second.filename, "alex (2).png");

        // Deleting original deck photo leaves avatar copy intact.
        fs::remove_file(&photo)?;
        assert!(avatars_dir.join("alex.png").is_file());
        assert_eq!(fs::read(avatars_dir.join("alex.png"))?, b"photo-bytes");

        // Path traversal is rejected.
        assert!(copy_photo_to_avatar_in(root.path(), "../config.json").is_err());
        assert!(delete_avatar_in(root.path(), "../photos/alex.png").is_err());

        // Deleting one avatar leaves the other intact.
        delete_avatar_in(root.path(), "alex.png").unwrap();
        assert!(!avatars_dir.join("alex.png").exists());
        assert!(avatars_dir.join("alex (2).png").is_file());
        Ok(())
    }

    #[test]
    fn only_recognizes_named_santa_recordings() -> io::Result<()> {
        let root = tempfile::tempdir()?;
        let dir = media_dir(root.path(), "audio")?;
        for file in ["Santa.WAV", "santa.txt", "not-santa.mp3"] {
            fs::write(dir.join(file), b"audio")?;
        }
        let items = recordings(&dir).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].filename, "Santa.WAV");
        Ok(())
    }
}
