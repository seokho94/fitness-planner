import { create } from 'zustand';
import type { IsoDateTime } from '@/domain/types';

/**
 * 휴식 타이머 표시 상태 (T6 4.4.3절, IA 2.5절). 종료 예정 시각은 DB(`restTimerEndsAt`)에 있고,
 * 여기는 시트 열림·종료 안내처럼 화면을 옮겨도 유지할 표시 상태만 둔다.
 */
export interface RestTimerState {
  sheetOpen: boolean;
  /** 시트 종료 화면을 보이기 시작한 시각(ms). 아니면 `null` */
  finishedAt: number | null;
  /** S-08 헤더 "휴식 끝"을 보이기 시작한 시각(ms). 아니면 `null` */
  noticeAt: number | null;
  /** 종료 처리한 `restTimerEndsAt`. `null` 저장이 실패해 DB에 남아도 이 값이면 대기로 본다(T6 4.4.6절) */
  handledEndsAt: IsoDateTime | null;
  openSheet(): void;
  closeSheet(): void;
  /** 화면에 있을 때 0초가 됨. 시트가 열려 있으면 종료 화면, 닫혀 있으면 헤더 "휴식 끝" */
  finish(endsAt: IsoDateTime, at: number): void;
  /** 복귀·진입 때 이미 지나 있음. 소리 없이 정리하고 헤더 "휴식 끝" */
  expire(endsAt: IsoDateTime, at: number): void;
  /** 앱 시작 복구에서 지난 값을 정리했는데 `null` 저장이 실패함. 안내 없이 대기로 본다(T6 4.7.5절) */
  markHandled(endsAt: IsoDateTime): void;
  /** 건너뛰기: 저장을 기다리지 않고 대기로 보인다 */
  dismiss(endsAt: IsoDateTime): void;
  /** 건너뛰기 저장 실패: 다시 실행 중으로 보인다 */
  undoDismiss(endsAt: IsoDateTime): void;
  clearNotice(): void;
  reset(): void;
}

const INITIAL = { sheetOpen: false, finishedAt: null, noticeAt: null, handledEndsAt: null };

export const useRestTimerStore = create<RestTimerState>()((set) => ({
  ...INITIAL,
  openSheet: () => set({ sheetOpen: true, finishedAt: null, noticeAt: null }),
  closeSheet: () => set({ sheetOpen: false, finishedAt: null }),
  finish: (endsAt, at) =>
    set((state) =>
      state.sheetOpen
        ? { handledEndsAt: endsAt, finishedAt: at }
        : { handledEndsAt: endsAt, noticeAt: at },
    ),
  expire: (endsAt, at) =>
    set({ handledEndsAt: endsAt, sheetOpen: false, finishedAt: null, noticeAt: at }),
  markHandled: (endsAt) => set({ handledEndsAt: endsAt }),
  dismiss: (endsAt) => set({ handledEndsAt: endsAt, sheetOpen: false, finishedAt: null }),
  undoDismiss: (endsAt) =>
    set((state) => (state.handledEndsAt === endsAt ? { handledEndsAt: null } : {})),
  clearNotice: () => set({ noticeAt: null }),
  reset: () => set(INITIAL),
}));
