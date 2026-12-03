import { useLocation, useNavigate } from 'react-router-dom';
import { IconBack } from './Icons';

export function BackButton({ fallback = '/today' }: { fallback?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <button
      type="button"
      className="back"
      aria-label="뒤로가기"
      onClick={() => {
        if (location.key === 'default') navigate(fallback);
        else navigate(-1);
      }}
    >
      <IconBack />
    </button>
  );
}
