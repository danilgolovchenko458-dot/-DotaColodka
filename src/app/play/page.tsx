import type { Metadata } from "next";
import { GameBoard } from "../../components/game/game-board";

export const metadata: Metadata = {
  title: "Game 1 — партия",
  description:
    "Фэнтезийная карточная партия Свет против Тьмы: выберите сторону со своим баффом, соберите колоду из предложенных карт и сразитесь с ботом — три ряда, погода, руны, знамёна и матч до двух побед.",
};

export default function PlayPage() {
  return <GameBoard />;
}
