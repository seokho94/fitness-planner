import type { FilePort } from '../types';

/** 포커스가 돌아온 뒤 change 이벤트를 기다리는 시간(cancel 이벤트 미지원 브라우저 대비) */
const PICK_FOCUS_GRACE_MS = 500;

/**
 * 내보내기는 Blob 다운로드(<a download>), 가져오기는 <input type="file">(PI 4.6절).
 * exportFile은 사용자 제스처(버튼 클릭 처리) 안에서 불러야 한다(LC 9장).
 */
export function createWebFiles(win: Window & typeof globalThis = window): FilePort {
  const doc = win.document;

  return {
    async exportFile({ fileName, mimeType, content }) {
      try {
        const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
        const url = win.URL.createObjectURL(blob);
        const anchor = doc.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.rel = 'noopener';
        anchor.style.display = 'none';
        doc.body.appendChild(anchor);
        try {
          anchor.click();
        } finally {
          anchor.remove();
          // 클릭 직후 바로 해제하면 일부 브라우저에서 다운로드가 끊기므로 다음 틱에 해제한다.
          win.setTimeout(() => win.URL.revokeObjectURL(url), 0);
        }
        return 'saved';
      } catch (error) {
        console.error('[platform] 파일 내보내기 실패', error);
        return 'cancelled';
      }
    },

    pickImportFile() {
      return new Promise<File | null>((resolve) => {
        const input = doc.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.style.display = 'none';

        let settled = false;
        const finish = (file: File | null) => {
          if (settled) return;
          settled = true;
          win.removeEventListener('focus', onFocus);
          input.remove();
          resolve(file);
        };
        // cancel 이벤트를 지원하지 않는 브라우저: 창에 포커스가 돌아왔는데 파일이 없으면 취소로 본다.
        const onFocus = () => {
          win.setTimeout(() => finish(input.files?.[0] ?? null), PICK_FOCUS_GRACE_MS);
        };

        input.addEventListener('change', () => finish(input.files?.[0] ?? null));
        input.addEventListener('cancel', () => finish(null));
        win.addEventListener('focus', onFocus, { once: true });

        doc.body.appendChild(input);
        try {
          input.click();
        } catch (error) {
          console.error('[platform] 파일 선택 실패', error);
          finish(null);
        }
      });
    },
  };
}
