import { BOSS_CONFIGS, KEYWORD_ORDER, KEYWORDS } from "../../game/bosses";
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
    ["morale", "volley", "heal", "spy", "commander", "mirror"] as const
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
  const bosses = Object.values(BOSS_CONFIGS);
  const keywords = KEYWORD_ORDER.map((id) => KEYWORDS[id]);
  return (
    <ul className="rules-list">
      <li>
        В меню вы выбираете сторону — <strong>Свет</strong> или{" "}
        <strong>Тьму</strong> — и колоду из предложенных карт. Соперник — босс
        по стилю из профиля главного меню: он играет за другую сторону своей
        колодой из 16 героев и 4 особых карт.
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
        Свет — 27 героев: 11 ближнего и 16 дальнего боя, и 4 особые карты. Тьма
        — 26 героев: 11 ближнего и 15 дальнего боя, и 4 особые карты. Осадного
        ряда нет. Всего 61 карта: 53 героя и 8 особых. У каждой стороны 3 погоды
        и ясная погода. В матч идёт выбранная в меню колода из 20 карт: ровно 16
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
            ? `${weatherList}. Мороз и туман бьют по своему ряду, а ливни «След Громовержца» и «Кара Мейден» — по всем рядам: видимая сила карт задетых рядов равна 1 у обеих сторон — и у вышедших раньше, и у вышедших позже, пока погоду не снимут ясной погодой. Разыгрывается кликом по ряду этого типа на любом поле.`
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
      <li>
        <strong>Боссы по стилям</strong> — «Лес» ведёт Друид, «Ночь» — Вампир,
        «Ставка» — Тёмный купец. Сложность профиля задаёт старт и предел заряда
        ультимативной способности (Странник 0/4, Охотник 1/3, Арбитр 2/3; шаг 1)
        и бюджет добора бота на догон (2, 2 и 3 карты). Заряд растёт в начале
        хода босса; при достижении предела ультимативная способность срабатывает
        автоматически, а заряд сбрасывается в 0. Синергия школы: карта школы
        босса при выходе на его поле получает +1 к силе, если там уже есть
        другая карта той же школы.
      </li>
      {bosses.map((boss) => (
        <li key={boss.id}>
          <strong>
            {boss.name} «{boss.title}» · {boss.schoolName}
          </strong>{" "}
          — пассивная «{boss.passive.name}»: {boss.passive.text}. Ультимативная
          «{boss.ultimate.name}»: {boss.ultimate.text}.
        </li>
      ))}
      <li>
        <strong>Ключевые слова</strong> действуют в матче с боссом у обеих
        сторон; у карты не больше одного слова, оно работает вместе со
        способностью героя. Шпион при выходе к сопернику ключевое слово не
        запускает.
      </li>
      {keywords.map((keyword) => (
        <li key={keyword.id}>
          <strong>
            {keyword.icon} {keyword.name}
          </strong>{" "}
          — {keyword.text}.
        </li>
      ))}
    </ul>
  );
}
