import { ArenaPreview } from '../features/battle/arena-preview';
import titleArt from '../../reference/assets/png/retina/ui/menu/title_pirate_battle.png';

export function App() {
  return (
    <main className="game-shell">
      <header className="game-heading">
        <h1><img src={titleArt} alt="Pirate Battle" width="768" height="256" /></h1>
      </header>
      <ArenaPreview />
    </main>
  );
}
