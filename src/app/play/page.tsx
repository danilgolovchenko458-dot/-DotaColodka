import type { Metadata } from "next";
import { GameBoard } from "../../components/game/game-board";

export const metadata: Metadata = {
  title: "Game 1 — партия",
  description:
    "Фэнтезийная карточная партия Свет против Тьмы: три ряда, погода, руны, знамёна, пас и матч до двух побед.",
};

export default function PlayPage() {
  return <GameBoard />;
}
