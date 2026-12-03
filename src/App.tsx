import { BrowserRouter } from 'react-router-dom';
import { Shell } from './components/Shell';
import { AppState } from './state/AppState';

export default function App() {
  return (
    <BrowserRouter>
      <AppState>
        <Shell />
      </AppState>
    </BrowserRouter>
  );
}
