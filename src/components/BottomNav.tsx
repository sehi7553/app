import { NavLink, useLocation } from 'react-router-dom';
import { IconCapsule, IconChart, IconChat, IconHeart, IconUser } from './Icons';

const REPORT_PATHS = ['/evaluate', '/analyze', '/compare'];

export function BottomNav() {
  const { pathname } = useLocation();
  const reportActive = REPORT_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  return (
    <nav className="nav" aria-label="주요 메뉴">
      <div className="nav-brand">
        <img src="/consultant.jpg" alt="" />
        <div>
          <strong>AI 영양제</strong>
          <small>컨설팅</small>
        </div>
      </div>
      <NavLink to="/today" className={({ isActive }) => `nav-slot${isActive ? ' active' : ''}`}>
        {({ isActive }) => (
          <>
            <IconHeart filled={isActive} />
            <span>홈</span>
          </>
        )}
      </NavLink>
      <NavLink to="/cabinet" className={({ isActive }) => `nav-slot${isActive ? ' active' : ''}`}>
        <IconCapsule />
        <span>내 영양제</span>
      </NavLink>
      <NavLink to="/consult" className={({ isActive }) => `nav-slot${isActive ? ' active' : ''}`}>
        <IconChat />
        <span>AI 상담</span>
      </NavLink>
      <NavLink to="/evaluate" className={() => `nav-slot${reportActive ? ' active' : ''}`}>
        <IconChart />
        <span>리포트</span>
      </NavLink>
      <NavLink to="/my" className={({ isActive }) => `nav-slot${isActive ? ' active' : ''}`}>
        <IconUser />
        <span>마이</span>
      </NavLink>
    </nav>
  );
}
