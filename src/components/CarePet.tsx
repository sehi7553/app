import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PetMood, PetStage, PetStatus } from '../lib/pet';
import { PET_LOOKS, PET_STAGE_LABEL } from '../lib/pet';

export function CarePet({ pet }: { pet: PetStatus }) {
  const [open, setOpen] = useState(false);
  const portalRoot = typeof document !== 'undefined' ? document.getElementById('phone-root') : null;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`care-pet card mood-${pet.mood} stage-${pet.stage}`}
        aria-live="polite"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <div className="care-pet-visual" aria-hidden="true">
          <PetSprite stage={pet.stage} mood={pet.mood} />
        </div>
        <div className="care-pet-copy">
          <strong>{pet.title}</strong>
          <p>{pet.line}</p>
          <div className="care-pet-meta">
            <span>연속 {pet.streak}일</span>
            {pet.todayTotal > 0 && <span>오늘 {Math.round(pet.todayRatio * 100)}%</span>}
            {pet.missStreak > 0 && pet.mood !== 'happy' && pet.mood !== 'grow' && <span>빈 날 {pet.missStreak}일</span>}
            <span className="care-pet-hint">모습 보기</span>
          </div>
        </div>
      </button>

      {open &&
        portalRoot &&
        createPortal(
          <div className="care-pet-overlay" role="dialog" aria-modal="true" aria-label="챙김쥐 모습 도감">
            <button type="button" className="care-pet-backdrop" aria-label="닫기" onClick={() => setOpen(false)} />
            <div className="care-pet-sheet">
              <div className="handle" />
              <div className="sheet-head">
                <h2>챙김쥐 모습</h2>
                <button type="button" className="sheet-x" aria-label="닫기" onClick={() => setOpen(false)}>
                  ×
                </button>
              </div>
              <p className="muted">지금 모습과 앞으로 볼 수 있는 모습을 모아 봤어요.</p>
              <div className="care-pet-gallery">
                {PET_LOOKS.map((look) => {
                  const current = look.stage === pet.stage && look.mood === pet.mood;
                  return (
                    <div key={`${look.stage}-${look.mood}`} className={current ? 'care-pet-look on' : 'care-pet-look'}>
                      <div className={`care-pet-look-visual mood-${look.mood}`}>
                        <PetSprite stage={look.stage} mood={look.mood} />
                      </div>
                      <strong>{look.label}</strong>
                      <small>
                        {PET_STAGE_LABEL[look.stage]} · {look.how}
                      </small>
                      {current && <em>지금</em>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          portalRoot,
        )}
    </>
  );
}

function PetSprite({ stage, mood }: { stage: PetStage; mood: PetMood }) {
  const blush = mood === 'happy' || mood === 'grow';
  const sick = mood === 'sick';
  const worried = mood === 'worried';

  return (
    <div className={`pet-sprite stage-${stage}`}>
      {stage === 'egg' ? (
        <svg viewBox="0 0 120 120" className="pet-svg">
          <ellipse cx="60" cy="68" rx="28" ry="34" fill="#fff7e8" stroke="#f0c27a" strokeWidth="3" />
          <path d="M42 58c8-10 28-10 36 0" fill="none" stroke="#f0c27a" strokeWidth="2" opacity="0.5" />
          <circle cx="50" cy="64" r="3" fill="#5b4636" />
          <circle cx="70" cy="64" r="3" fill="#5b4636" />
          <path
            d={
              blush
                ? 'M50 74c5 9 15 9 20 0'
                : sick || worried
                  ? 'M52 78c4 2 12 2 16 0'
                  : 'M54 76h12'
            }
            fill="none"
            stroke="#5b4636"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {blush && (
            <>
              <ellipse cx="44" cy="72" rx="3.5" ry="2.2" fill="#ffb4b4" opacity="0.7" />
              <ellipse cx="76" cy="72" rx="3.5" ry="2.2" fill="#ffb4b4" opacity="0.7" />
            </>
          )}
        </svg>
      ) : (
        <svg viewBox="0 0 120 120" className="pet-svg">
          <ellipse cx="60" cy="96" rx="26" ry="6" fill="#dfe3ea" opacity="0.8" />
          <path d="M38 40c0-16 10-28 22-28s22 12 22 28v28c0 14-10 24-22 24S38 82 38 68V40z" fill="#f4f1ec" stroke="#c9b8a6" strokeWidth="2.5" />
          <circle cx="42" cy="34" r="10" fill="#f4f1ec" stroke="#c9b8a6" strokeWidth="2.5" />
          <circle cx="78" cy="34" r="10" fill="#f4f1ec" stroke="#c9b8a6" strokeWidth="2.5" />
          <circle cx="42" cy="34" r="4" fill="#8d6e57" />
          <circle cx="78" cy="34" r="4" fill="#8d6e57" />
          <ellipse cx="60" cy="58" rx="18" ry="16" fill="#fff" />
          {sick ? (
            <>
              <path d="M48 52c2 3 5 3 7 0M65 52c2 3 5 3 7 0" fill="none" stroke="#5b4636" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="44" cy="62" r="3.5" fill="#7ec8ff" opacity="0.85" />
              <path d="M52 72c5-4 11-4 16 0" fill="none" stroke="#5b4636" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : worried ? (
            <>
              <circle cx="52" cy="54" r="3.2" fill="#5b4636" />
              <circle cx="68" cy="54" r="3.2" fill="#5b4636" />
              <path d="M54 70c4-2 8-2 12 0" fill="none" stroke="#5b4636" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M46 48l6 3M74 48l-6 3" fill="none" stroke="#5b4636" strokeWidth="2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="52" cy="54" r="3.4" fill="#5b4636" />
              <circle cx="68" cy="54" r="3.4" fill="#5b4636" />
              <path d={mood === 'grow' ? 'M50 68c5 8 15 8 20 0' : 'M52 68c4 6 12 6 16 0'} fill="none" stroke="#5b4636" strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}
          {blush && !sick && (
            <>
              <ellipse cx="44" cy="62" rx="4" ry="2.5" fill="#ffb4b4" opacity="0.7" />
              <ellipse cx="76" cy="62" rx="4" ry="2.5" fill="#ffb4b4" opacity="0.7" />
            </>
          )}
          {mood === 'grow' && (
            <>
              <circle cx="24" cy="28" r="3" fill="#3182f6" />
              <circle cx="96" cy="34" r="2.5" fill="#f0a020" />
              <circle cx="30" cy="78" r="2.2" fill="#2aa89a" />
            </>
          )}
          <rect x="48" y="40" width="24" height="10" rx="3" fill="#5b8def" opacity="0.35" />
        </svg>
      )}
    </div>
  );
}
