import { gameConfig } from "~/modules/config";

export default function HomePage() {
  return (
    <main>
      <h1>{gameConfig.title}</h1>
    </main>
  );
}
