// vite.config.ts의 define으로 주입하는 빌드 상수.

/** package.json의 version */
declare const __APP_VERSION__: string;
/** 커밋 해시 앞 7자리(git이 없으면 'dev') */
declare const __APP_BUILD__: string;
