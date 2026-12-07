import { loadGame } from "~/modules/api";
import { GameApp } from "~/ui/shell";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <GameApp initial={loadGame()} />;
}
