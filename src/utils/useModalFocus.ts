import { useEffect, useRef } from 'react';

/**
 * 네이티브 <dialog> 모달을 마운트 시 showModal()로 열어
 * 브라우저 기본 포커스 트랩·초점 복원·Escape 닫기를 활용합니다.
 */
export function useNativeDialog() {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (!el.open && typeof el.showModal === 'function') {
      el.showModal();
    }
    return () => {
      if (el.open) {
        el.close();
      }
    };
  }, []);

  return dialogRef;
}
