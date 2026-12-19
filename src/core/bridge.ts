import { convertFileSrc, invoke } from '@tauri-apps/api/core'
import { confirm } from '@tauri-apps/plugin-dialog'
import type { AppConfig, MediaFile, UpdateInfo } from './types'

type FileInfo = Omit<MediaFile, 'url'>
const media = (file: FileInfo): MediaFile => ({ ...file, url: convertFileSrc(file.path) })
const list = async (command: string) => (await invoke<FileInfo[]>(command)).map(media)
async function optionalFile(command: string) {
  const file = await invoke<FileInfo | null>(command)
  return file && media(file)
}

export const bridge = {
  load: () => invoke<AppConfig>('load_config'),
  save: (config: AppConfig) => invoke<void>('save_config', { config }),
  photos: () => list('list_photos'),
  importPhotos: () => list('import_photos'),
  deletePhoto: (filename: string) => invoke<void>('delete_photo', { filename }),
  clearPhotos: () => invoke<void>('clear_photos'),
  avatars: () => list('list_avatars'),
  importAvatar: () => optionalFile('import_avatar'),
  copyPhotoToAvatar: async (filename: string) => media(await invoke<FileInfo>('copy_photo_to_avatar', { filename })),
  deleteAvatar: (filename: string) => invoke<void>('delete_avatar', { filename }),
  music: () => list('list_music'),
  importMusic: () => list('import_music'),
  clearMusic: () => invoke<void>('clear_music'),
  santa: () => optionalFile('get_santa_audio'),
  importSanta: () => optionalFile('import_santa_audio'),
  clearSanta: () => invoke<void>('clear_santa_audio'),
  folder: () => invoke<void>('open_data_folder'),
  appVersion: () => invoke<string>('get_app_version'),
  checkForUpdate: (token?: string) => invoke<UpdateInfo>('check_for_update', { token: token || null }),
  installUpdate: (assetUrl: string, token?: string) =>
    invoke<void>('install_update', { assetUrl, token: token || null }),
  exit: () => invoke<void>('exit_app'),
  confirm: (message: string) => confirm(message, { title: 'Friendsmas Game', kind: 'warning' }),
}
