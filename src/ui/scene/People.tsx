import { sceneSize } from "./layout";
import styles from "./scene.module.css";
import { people, personSprite, personUrl, pick } from "./sprites";

type Pose = "idle" | "walk" | "cheer";

type PersonProps = {
  readonly x: number;
  readonly index: number;
  readonly pose: Pose;
  readonly className?: string;
  readonly facing?: "left" | "right";
  readonly carrying?: "bag" | "nothing";
};

const poseFrame: Readonly<Record<Exclude<Pose, "walk">, number>> = {
  idle: 0,
  cheer: personSprite.cheer,
};

const scale = sceneSize.personHeight / personSprite.height;
const width = personSprite.width * scale;

export function Person({ x, index, pose, className, facing = "right", carrying }: PersonProps) {
  const top = sceneSize.feet - sceneSize.personHeight;
  const left = x - width / 2;
  const flip = facing === "left" ? `matrix(-1 0 0 1 ${String(x * 2)} 0)` : undefined;
  const frame = pose === "walk" ? personSprite.walkFrom : poseFrame[pose];
  return (
    <g className={className} style={{ animationDelay: `${String((index % 5) * 0.15)}s` }}>
      <g transform={flip} className={pose === "idle" ? styles.bob : undefined}>
        <ellipse
          cx={x}
          cy={sceneSize.feet - 1}
          rx={width * 0.32}
          ry={3}
          className={styles.shadow}
        />
        <svg
          x={left}
          y={top}
          width={width}
          height={sceneSize.personHeight}
          viewBox={`0 0 ${String(personSprite.width)} ${String(personSprite.height)}`}
          overflow="hidden"
        >
          <image
            href={personUrl(pick(people, index))}
            width={personSprite.width * personSprite.frames}
            height={personSprite.height}
            className={pose === "walk" ? styles.walk : undefined}
            style={{ transform: `translateX(-${String(frame * personSprite.width)}px)` }}
          />
        </svg>
        {carrying === "bag" ? (
          <rect
            x={x + width * 0.18}
            y={top + sceneSize.personHeight * 0.5}
            width={width * 0.26}
            height={width * 0.3}
            rx={2}
            className={styles.bag}
          />
        ) : null}
      </g>
      {carrying === "nothing" ? (
        <text x={x} y={top - 4} textAnchor="middle" className={styles.question}>
          ?
        </text>
      ) : null}
    </g>
  );
}

export function Queue({ door, count }: Readonly<{ door: number; count: number }>) {
  return (
    <g>
      {Array.from({ length: count }, (_, index) => count - 1 - index).map((place) => (
        <Person key={place} x={door - 44 - place * sceneSize.queueStep} index={place} pose="idle" />
      ))}
    </g>
  );
}
