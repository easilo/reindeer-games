use serde::{Deserialize, Serialize};
use std::{
    cmp::Ordering,
    fs,
    io::{self, Read},
    path::{Path, PathBuf},
    process::Command,
    time::Duration,
};
use tauri::AppHandle;

pub const REPO: &str = "easilo/friendsmas-game";
pub const ASSET_NAME: &str = "FriendsmasGame.exe";
pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

const MIN_EXE_BYTES: u64 = 1_000_000;

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub tag: String,
    pub title: String,
    pub notes: String,
    pub published_at: String,
    pub release_url: String,
    pub asset_url: Option<String>,
    pub asset_size: u64,
    pub update_available: bool,
    pub can_install: bool,
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    body: String,
    #[serde(default)]
    published_at: String,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Deserialize)]
struct GitHubAsset {
    name: String,
    url: String,
    #[serde(default)]
    size: u64,
}

pub fn parse_version(raw: &str) -> Option<(u64, u64, u64)> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let core = trimmed.split(['-', '+']).next()?;
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some((major, minor, patch))
}

pub fn is_newer(latest: &str, current: &str) -> bool {
    match (parse_version(latest), parse_version(current)) {
        (Some(a), Some(b)) => a.cmp(&b) == Ordering::Greater,
        _ => false,
    }
}

pub fn is_allowed_asset_url(url: &str) -> bool {
    let api_prefix = format!("https://api.github.com/repos/{REPO}/releases/assets/");
    let web_prefix = format!("https://github.com/{REPO}/releases/download/");
    url.starts_with(&api_prefix) || url.starts_with(&web_prefix)
}

pub fn has_pe_header(bytes: &[u8]) -> bool {
    bytes.len() >= 2 && bytes[0] == b'M' && bytes[1] == b'Z'
}

fn backup_path(exe: &Path) -> PathBuf {
    let mut name = exe.as_os_str().to_os_string();
    name.push(".old");
    PathBuf::from(name)
}

fn staging_path(exe: &Path) -> PathBuf {
    let mut name = exe.as_os_str().to_os_string();
    name.push(".new");
    PathBuf::from(name)
}

pub fn cleanup_old_executable(current_exe: &Path) {
    let _ = fs::remove_file(backup_path(current_exe));
    let _ = fs::remove_file(staging_path(current_exe));
}

pub fn swap_executable(current_exe: &Path, staged_exe: &Path) -> io::Result<PathBuf> {
    let backup = backup_path(current_exe);
    if backup.exists() {
        let _ = fs::remove_file(&backup);
    }
    fs::rename(current_exe, &backup)?;
    if let Err(err) = fs::rename(staged_exe, current_exe) {
        let _ = fs::rename(&backup, current_exe);
        return Err(err);
    }
    Ok(backup)
}

fn resolve_token(token: Option<String>) -> Option<String> {
    token
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .or_else(|| {
            std::env::var("FRIENDSMAS_GITHUB_TOKEN")
                .ok()
                .map(|t| t.trim().to_string())
                .filter(|t| !t.is_empty())
        })
}

fn http_agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(60))
        .user_agent(&format!("FriendsmasGame/{CURRENT_VERSION}"))
        .build()
}

fn map_ureq_error(err: ureq::Error, has_token: bool) -> String {
    match err {
        ureq::Error::Status(404, _) => {
            if has_token {
                "No published release found, or the token lacks Contents (read) access.".into()
            } else {
                "No public release found. If this repo is private, enter a GitHub token with Contents (read) access or make the repo public.".into()
            }
        }
        ureq::Error::Status(401 | 403, _) => {
            "GitHub rejected the request (unauthorized or rate-limited). Check your token or try again later.".into()
        }
        ureq::Error::Status(code, _) => format!("GitHub returned HTTP {code}."),
        ureq::Error::Transport(_) => {
            "Couldn’t reach GitHub. Connect to the internet to check for updates.".into()
        }
    }
}

pub fn fetch_latest_release(token: Option<String>) -> Result<UpdateInfo, String> {
    let resolved_token = resolve_token(token);
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let mut req = http_agent()
        .get(&url)
        .set("Accept", "application/vnd.github+json")
        .set("X-GitHub-Api-Version", "2022-11-28");
    if let Some(ref t) = resolved_token {
        req = req.set("Authorization", &format!("Bearer {t}"));
    }

    let resp = req
        .call()
        .map_err(|e| map_ureq_error(e, resolved_token.is_some()))?;
    let release: GitHubRelease =
        serde_json::from_reader(resp.into_reader()).map_err(|e| format!("Invalid GitHub response: {e}"))?;

    let asset = release
        .assets
        .into_iter()
        .find(|a| a.name.eq_ignore_ascii_case(ASSET_NAME));
    let latest_version = release.tag_name.trim().trim_start_matches(['v', 'V']).to_string();
    let update_available = is_newer(&release.tag_name, CURRENT_VERSION);
    let can_install = !cfg!(debug_assertions) && asset.is_some();

    Ok(UpdateInfo {
        current_version: CURRENT_VERSION.to_string(),
        latest_version,
        tag: release.tag_name,
        title: if release.name.trim().is_empty() {
            "Latest Release".into()
        } else {
            release.name
        },
        notes: release.body,
        published_at: release.published_at,
        release_url: release.html_url,
        asset_url: asset.as_ref().map(|a| a.url.clone()),
        asset_size: asset.map(|a| a.size).unwrap_or(0),
        update_available,
        can_install,
    })
}

pub fn download_and_install(
    app: &AppHandle,
    asset_url: &str,
    token: Option<String>,
) -> Result<(), String> {
    if cfg!(debug_assertions) {
        return Err(
            "In-app install is only available in the portable release build (FriendsmasGame.exe)."
                .into(),
        );
    }
    if !is_allowed_asset_url(asset_url) {
        return Err("Refused to download update from an untrusted URL.".into());
    }

    let current_exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let staged = staging_path(&current_exe);
    let _ = fs::remove_file(&staged);

    let resolved_token = resolve_token(token);
    let mut req = http_agent()
        .get(asset_url)
        .set("Accept", "application/octet-stream");
    if let Some(ref t) = resolved_token {
        req = req.set("Authorization", &format!("Bearer {t}"));
    }

    let resp = req
        .call()
        .map_err(|e| map_ureq_error(e, resolved_token.is_some()))?;

    let write_result = (|| -> Result<u64, String> {
        let mut reader = resp.into_reader();
        let mut header = [0u8; 2];
        reader
            .read_exact(&mut header)
            .map_err(|e| format!("Failed reading update download: {e}"))?;
        if !has_pe_header(&header) {
            return Err("Downloaded file is not a valid Windows executable.".into());
        }
        let mut file = fs::File::create(&staged)
            .map_err(|e| format!("Could not write update beside FriendsmasGame.exe: {e}"))?;
        io::Write::write_all(&mut file, &header).map_err(|e| e.to_string())?;
        let rest = io::copy(&mut reader, &mut file)
            .map_err(|e| format!("Download interrupted: {e}"))?;
        file.sync_all().map_err(|e| e.to_string())?;
        Ok(rest + 2)
    })();

    let bytes_written = match write_result {
        Ok(n) => n,
        Err(e) => {
            let _ = fs::remove_file(&staged);
            return Err(e);
        }
    };

    if bytes_written < MIN_EXE_BYTES {
        let _ = fs::remove_file(&staged);
        return Err("Downloaded update appears incomplete.".into());
    }

    swap_executable(&current_exe, &staged)
        .map_err(|e| format!("Could not replace FriendsmasGame.exe: {e}"))?;

    Command::new(&current_exe)
        .spawn()
        .map_err(|e| format!("Updated, but failed to relaunch FriendsmasGame.exe: {e}"))?;
    app.exit(0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_compares_semver_versions() {
        assert_eq!(parse_version("v1.2.3"), Some((1, 2, 3)));
        assert_eq!(parse_version("1.10.0-beta.1"), Some((1, 10, 0)));
        assert_eq!(parse_version("2.0"), Some((2, 0, 0)));
        assert_eq!(parse_version("invalid"), None);

        assert!(is_newer("v1.2.0", "1.1.0"));
        assert!(is_newer("v2.0.0", "1.9.9"));
        assert!(is_newer("1.1.1", "1.1.0"));
        assert!(!is_newer("v1.1.0", "1.1.0"));
        assert!(!is_newer("v1.0.9", "1.1.0"));
    }

    #[test]
    fn validates_asset_urls_and_pe_headers() {
        assert!(is_allowed_asset_url(
            "https://api.github.com/repos/easilo/friendsmas-game/releases/assets/12345"
        ));
        assert!(is_allowed_asset_url(
            "https://github.com/easilo/friendsmas-game/releases/download/v1.1.0/FriendsmasGame.exe"
        ));
        assert!(!is_allowed_asset_url("https://evil.example/FriendsmasGame.exe"));
        assert!(!is_allowed_asset_url(
            "https://api.github.com/repos/other/repo/releases/assets/12345"
        ));

        assert!(has_pe_header(b"MZ\x90\x00"));
        assert!(!has_pe_header(b"<!doctype html>"));
        assert!(!has_pe_header(b"M"));
    }

    #[test]
    fn swaps_and_cleans_up_executable_safely() -> io::Result<()> {
        let dir = tempfile::tempdir()?;
        let exe = dir.path().join("FriendsmasGame.exe");
        let staged = staging_path(&exe);
        fs::write(&exe, b"MZold-version")?;
        fs::write(&staged, b"MZnew-version")?;

        let backup = swap_executable(&exe, &staged)?;
        assert_eq!(fs::read(&exe)?, b"MZnew-version");
        assert_eq!(fs::read(&backup)?, b"MZold-version");
        assert!(!staged.exists());

        cleanup_old_executable(&exe);
        assert!(!backup.exists());
        assert!(exe.exists());
        Ok(())
    }

    #[test]
    fn rolls_back_if_staged_executable_is_missing() -> io::Result<()> {
        let dir = tempfile::tempdir()?;
        let exe = dir.path().join("FriendsmasGame.exe");
        let missing = staging_path(&exe);
        fs::write(&exe, b"MZoriginal")?;

        assert!(swap_executable(&exe, &missing).is_err());
        assert_eq!(fs::read(&exe)?, b"MZoriginal");
        Ok(())
    }
}
