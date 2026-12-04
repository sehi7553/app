import { CONDITIONS } from '../data/conditions';
import { CONCERNS } from '../data/concerns';
import { useApp } from '../state/AppState';
import type { ConcernId, ConditionId, Sex } from '../types';

export function MyPage() {
  const { profile, setProfile, showToast } = useApp();

  const saveProfile = (patch: Parameters<typeof setProfile>[0], message: string) => {
    setProfile(patch);
    showToast(message);
  };

  const toggleCondition = (id: ConditionId) => {
    const has = profile.conditions.includes(id);
    saveProfile(
      {
        conditions: has ? profile.conditions.filter((item) => item !== id) : [...profile.conditions, id],
      },
      has ? '건강 상태를 빼 두었어요' : '건강 상태를 저장했어요',
    );
  };

  const toggleConcern = (id: ConcernId) => {
    const has = profile.concerns.includes(id);
    saveProfile(
      {
        concerns: has ? profile.concerns.filter((item) => item !== id) : [...profile.concerns, id],
      },
      has ? '고민을 빼 두었어요' : '고민을 저장했어요',
    );
  };

  return (
    <div className="page">
      <header className="topbar">
        <span className="spacer" />
        <h1>마이</h1>
        <span className="spacer" />
      </header>

      <section className="card my-hero">
        <img className="profile-photo" src="/consultant.jpg" alt="" />
        <div>
          <strong>{profile.name.trim() || '영양 친구'}</strong>
          <p className="muted">기록은 이 브라우저에만 저장돼요.</p>
        </div>
      </section>

      <label className="field">
        <span>이름</span>
        <input
          value={profile.name}
          maxLength={12}
          placeholder="선택"
          onChange={(event) => setProfile({ name: event.target.value })}
          onBlur={() => {
            if (profile.name.trim()) showToast('이름을 저장했어요');
          }}
        />
      </label>

      <p className="section-label">참고치 기준</p>
      <div className="seg">
        {(
          [
            ['female', '여성'],
            ['male', '남성'],
            ['common', '공통'],
          ] as const
        ).map(([id, label]) => {
          const selected = id === 'common' ? profile.sex == null : profile.sex === id;
          return (
            <button
              key={id}
              type="button"
              className={selected ? 'on' : ''}
              onClick={() =>
                saveProfile({ sex: id === 'common' ? null : (id as Sex) }, '참고치 기준을 저장했어요')
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      <p className="section-label">건강 상태 · 선택</p>
      <div className="condition-grid">
        {CONDITIONS.map((item) => {
          const on = profile.conditions.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={on ? 'condition-chip on' : 'condition-chip'}
              aria-pressed={on}
              onClick={() => toggleCondition(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <p className="section-label">요즘 고민 · 선택</p>
      <div className="condition-grid">
        {CONCERNS.map((item) => {
          const on = profile.concerns.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={on ? 'condition-chip on' : 'condition-chip'}
              aria-pressed={on}
              onClick={() => toggleConcern(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
