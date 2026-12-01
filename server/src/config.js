import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const tokenSecret = process.env.TOKEN_SECRET || 'rizhi-local-dev-secret-change-in-prod';

if (process.env.NODE_ENV === 'production' && !process.env.TOKEN_SECRET) {
  throw new Error('生产环境必须设置 TOKEN_SECRET');
}

export const config = {
  port: Number(process.env.PORT || 3080),
  host: process.env.HOST || '0.0.0.0',
  rootDir: ROOT_DIR,
  dataDir: process.env.DATA_DIR || path.join(ROOT_DIR, 'data'),
  dbPath: process.env.DB_PATH || path.join(ROOT_DIR, 'data', 'rizhi.sqlite'),
  uploadDir: process.env.UPLOAD_DIR || path.join(ROOT_DIR, 'uploads'),
  tokenSecret,
  wxAppId: process.env.WX_APPID || '',
  wxAppSecret: process.env.WX_APPSECRET || '',
  wxReminderTemplateId: process.env.WX_REMINDER_TEMPLATE_ID || '',
  wxReminderFieldTitle: process.env.WX_REMINDER_FIELD_TITLE || 'thing1',
  wxReminderFieldTime: process.env.WX_REMINDER_FIELD_TIME || 'time2',
  wxReminderFieldEpisode: process.env.WX_REMINDER_FIELD_EPISODE || 'thing3',
  wxMiniprogramState: process.env.WX_MINIPROGRAM_STATE || 'formal',
  reminderLeadMinutes: Number(process.env.REMINDER_LEAD_MINUTES || 60),
  reminderSchedulerEnabled: process.env.REMINDER_SCHEDULER_ENABLED !== '0',
  tmdbReadToken: process.env.TMDB_READ_TOKEN || '',
  tmdbApiKey: process.env.TMDB_API_KEY || '',
  tmdbBaseUrl: process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 25 * 1024 * 1024),
  maxBackupBytes: Number(process.env.MAX_BACKUP_BYTES || 120 * 1024 * 1024),
  mediaUrlTtlSeconds: Number(process.env.MEDIA_URL_TTL_SECONDS || 60 * 60),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  allowDevLogin: process.env.ALLOW_DEV_LOGIN === '1'
    || (process.env.ALLOW_DEV_LOGIN !== '0' && process.env.NODE_ENV !== 'production')
};
