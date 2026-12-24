import {
  ABILITY_INFO,
  ROWS,
  ROW_INFO,
  SIDE_BUFF_INFO,
  SIDE_INFO,
  SIDES,
  SPECIAL_INFO,
  SPECIAL_KINDS,
  WEATHER_INFO,
  weatherName,
} from "../../game/cards";

/** Общий список правил партии: памятка в бою и вкладка «Правила» в меню-книге. */
export function RulesList() {
  const abilities = (
    ["morale", "volley", "heal", "spy", "commander"] as const
  ).map((key) => ({ key, ...ABILITY_INFO[key] }));
  const specials = SPECIAL_KINDS.map((key) => ({
    key,
    ...SPECIAL_INFO[key],
  }));
  const weatherList = ROWS.map((row) => {
    const light = weatherName(row, "radiant");
    const dark = weatherName(row, "dire");
    const names =
      light === dark ? `«${light}»` : `«${light}» (Свет) и «${dark}» (Тьма)`;
    return `${WEATHER_INFO[row].icon} ${names} — ${ROW_INFO[row].name.toLowerCase()}`;
  }).join(", ");
  return (
    <ul className="rules-list">
      <li>
        В меню вы выбираете сторону — <strong>Свет</strong> или{" "}
        <strong>Тьму</strong> — и колоду из предложенных карт. Бот играет за
        другую сторону её набором по умолчанию.
      </li>
      {SIDES.map((side) => {
        const buff = SIDE_BUFF_INFO[side];
        return (
          <li key={side}>
            <strong>
              {buff.icon} {SIDE_INFO[side].name} — «{buff.name}»
            </strong>{" "}
            — {buff.text}
          </li>
        );
      })}
      <li>
        Коллекция Света — 31 карта: 27 героев (11 ближнего боя, 10 дальнего, 6
        осадных) и 4 особые. Коллекция Тьмы — 30 карт: 26 героев (10 ближнего
        боя, 10 дальнего, 6 осадных) и 4 особые. У каждой стороны 3 погоды и
        ясная погода. В матч идёт выбранная в меню колода из 20 карт: ровно 16
        героев и 4 особые.
      </li>
      <li>
        Первым в первом раунде ходит <strong>Свет</strong>, даже если вы выбрали
        Тьму. Дальше первым ходит победитель прошлого раунда, при ничьей —
        другая сторона. Ходите по очереди: сыграйте карту или скажите «Пас».
        Герой встаёт только в свой ряд. Спасовавший больше не играет в этом
        раунде; когда спасовали оба, раунд выигрывает тот, у кого больше сумма
        сил на поле с учётом погоды.
      </li>
      <li>
        Матч идёт до двух побед. Победа в раунде даёт кристалл, при ничьей
        кристалл не получает никто. Перед вторым раундом каждый берёт 2 карты,
        перед третьим — 1. Поле, погода и благословение зари очищаются перед
        новым раундом.
      </li>
      {specials.map((item) => (
        <li key={item.key}>
          <strong>
            {item.icon} {item.name}
          </strong>{" "}
          —{" "}
          {item.key === "weather"
            ? `${weatherList}. В «Буре Айсрока», «Ледяном Шипе», «Кромешном тумане» и «Следе Громовержца» сила всех карт этого ряда у обеих сторон становится 1. «Туман Айсрака» Тьмы даёт картам Тьмы силу 2, а картам Света — 1; «Кара Мейден» Тьмы — картам Тьмы 1, а картам Света — 0. Это действует и на карты, вышедшие в ряд позже, пока погоду не снимут ясной погодой. Разыгрывается кликом по ряду этого типа на любом поле.`
            : "«Свет Падшего» Света и «Взгляд Селемины» Тьмы снимают всю погоду со всех рядов; разыгрываются сразу по клику на карту."}
        </li>
      ))}
      <li>Особые карты уходят в сброс, Лекарь их не поднимает.</li>
      {abilities.map((item) => (
        <li key={item.key}>
          <strong>
            {item.icon} {item.name}
          </strong>{" "}
          — {item.text}.
        </li>
      ))}
    </ul>
  );
}
