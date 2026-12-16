import type { Metadata } from "next";
import { GameBoard } from "../../components/game/game-board";

export const metadata: Metadata = {
  title: "Game 1 — партия",
  description:
    "Карточная партия Свет против Тьмы: три ряда, пас, до двух побед.",
};

export default function PlayPage() {
  return <GameBoard />;
}
