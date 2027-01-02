# Рефы

Образцы, у которых зона сняла свои каркасы. Новые рефы дописываются, второй файл рефов в папке не заводится.

## Правила карточной партии

- [Gwent (The Witcher 3)](https://www.playgwent.com/) — три ряда (ближний бой, дальний бой, осада), ход по одной карте, пас, лучший из трёх раундов, шпионы и лекари; в «Game 1» сейчас два ряда (`melee`, `ranged`) без осады, ход по одной карте, пас, матч до двух побед, шпионы и лекари.
- [Gwent: погодные карты](https://gwent.fandom.com/wiki/Biting_Frost) — погода привязана к ряду (у Gwent — «Трескучий мороз» и другие), «Ясная погода» снимает эффект, а карты под погодой теряют силу.
- [Gwent: Commander's Horn](https://gwent.fandom.com/wiki/Commander%27s_Horn) — особая карта усиливает целый ряд, а не одну карту; в «Ведьмаке 3» удваивала силу ряда.
- [Gwent: Thronebreaker — Lyrian Banner](<https://gwent.fandom.com/wiki/Lyrian_Banner_(Thronebreaker)>) и [Dun Banner](https://gwent.fandom.com/wiki/Dun_Banner) — знамя как карта-защита ряда и иммунитет к погоде (Dun Banner Light Cavalry: immune to weather). В «Game 1» знамёна убраны из игры записью ⚖️ clear-weather-owner-arts-and-no-banners.
- [Gwent: камни-руны (Morana Runestone)](https://gwent.fandom.com/wiki/Morana_Runestone) — руны как отдельный вид особых карт. В «Game 1» руны убраны записью ⚖️ no-rune-cards.
- [Hearthstone](https://hearthstone.blizzard.com/) — рука веером внизу экрана: карта растёт и раскрывается при наведении, выбранная карта приподнята, состояния «можно сыграть» и «нельзя» читаются сразу.

## Меню, стороны и сборка колоды

- [Gwent: The Witcher Card Game (Wikipedia)](https://en.wikipedia.org/wiki/Gwent:_The_Witcher_Card_Game) — колода собирается из выбранной фракции с уникальной способностью лидера; есть минимальный размер колоды и доля отрядов.
- [Hearthstone (Wikipedia)](https://en.wikipedia.org/wiki/Hearthstone) — выбор героя-класса с уникальной силой героя, колода из 30 карт из коллекции и драфт колоды в «Арене» из предложенных на выбор карт.

## Меню-книга и сетка коллекции

- [Gwent: The Witcher Card Game](https://www.playgwent.com/) — конструктор колоды: крупные вертикальные карты в сетке, поиск и фильтры одной строкой сверху, счётчики и нижняя полоса действия; отсюда правая страница-сетка 4–5 колонок, карта `5 / 7`, минимум текста на карте и скролл только внутри сетки.
- [Hearthstone: коллекция карт](https://hearthstone.blizzard.com/) — коллекция с поиском, фильтрами по силе/классу/типу и счётчиком собранной колоды; отсюда фильтры-чипы «Все / 1–3 / 4–6 / 7+» и счётчики «Герои 16/16 · Особые 4/4».
- [Fable (video game)](<https://en.wikipedia.org/wiki/Fable_(video_game)>) — меню-книга с перелистыванием страниц при переходе между разделами; отсюда лист `.page-flipper` поверх правой страницы, поворот вокруг корешка и смена содержимого в середине переворота.
- [MDN: rotateY()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotateY) — 3D-поворот листа вокруг левого края (`transform-origin: left center`, `preserve-3d`, две грани с `backface-visibility: hidden`).
- [MDN: HTMLAudioElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLAudioElement) — шуршание переворота из готового WAV через `new Audio()`: `preload = "auto"`, сброс `currentTime` перед повтором и `play()` с перехватом отказа, без Web Audio.
- [Spread (typography)](<https://en.wikipedia.org/wiki/Spread_(typography)>) — второй прогон: разворот книги как физический предмет с левой и правой страницами, корешком посередине и закладками-вкладками по верхнему краю; отсюда `.book-spread`, `.book-spine`, `.book-tabs` и нижняя планка книги.
- [WAI-ARIA APG: Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) — вкладки-закладки с `role="tablist"`, `role="tab"`, `aria-selected` и управлением с клавиатуры.
- [MDN: rotateX()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotateX) — статичный наклон разворота книги `rotateX(3deg)` вокруг перспективы сцены; слежения за мышью нет, наклон не меняется.

## Фэнтезийное оформление

- [Gwent: The Witcher Card Game](https://www.playgwent.com/) — золочёные резные рамы карт, погодные эффекты поверх рядов, гербовые панели.
- [Art Nouveau](https://en.wikipedia.org/wiki/Art_Nouveau) — растительный орнамент и «линии удара хлыста»: из них собрана оплётка-филигрань рамок и панелей (в строгом стиле заменена двойными металлическими рамками; внутренняя филигрань карт `card-frame.svg` и `.hand-card::after` удалена записью ⚖️ card-frames-removed-all).
- [Dota 2](https://www.dota2.com/) — строгие угловатые панели из металла и камня, срезанные фаски и высокий контраст без мягких свечений: из них взят каркас строгого интерфейса.
- [MDN: background-image](https://developer.mozilla.org/en-US/docs/Web/CSS/background-image) — многослойный фон: плотная текстура ряда под затемняющим градиентом, чтобы имя и карты читались поверх лавы и леса.
- [Bruce Omori — Extreme Exposure](https://www.extremeexposure.com/) — автор исходной фотографии застывшей лавы, присланной владельцем как текстура рядов Тьмы (водяной знак с кадра обрезан).
- [Elder Futhark](https://en.wikipedia.org/wiki/Elder_Futhark) — знаки рун ᛏ, ᚱ, ᛟ как эмблемы рунных карт.

## Игровые шрифты

- [Russo One (Google Fonts)](https://fonts.google.com/specimen/Russo+One) — плотный геометрический шрифт-заголовок с кириллицей: заголовки, кнопки, числа, имена карт и сторон, подписи рядов и стопок; локальные woff2 в `public/fonts/`, лицензия OFL.
- [Play (Google Fonts)](https://fonts.google.com/specimen/Play) — читаемый игровой шрифт интерфейса с кириллицей в начертаниях 400 и 700: правила карт, подсказки, описания и основной текст; локальные woff2 в `public/fonts/`, лицензия OFL.

## Полноэкранный стол строго сверху

- [Legends of Runeterra](https://playruneterra.com/) — доска боя на весь экран: ряды делят высоту экрана, карты на поле читаются как плоские карты, рука лежит поверх нижнего края и не отнимает место у поля.
- [Marvel Snap](https://www.marvelsnap.com/) — компактные полноэкранные поля и крупные читаемые карты на столе без наклона камеры.
- [Tabletop Simulator](https://www.tabletopsimulator.com/) — вид строго сверху на стол в настольных играх: плоскость столешницы без перспективных искажений, чтобы карты читались.
- [MDN: flex](https://developer.mozilla.org/en-US/docs/Web/CSS/flex) — равное растягивание половин и рядов на всю высоту экрана вместо фиксированных высот.
- [MDN: aspect-ratio](https://developer.mozilla.org/en-US/docs/Web/CSS/aspect-ratio) — карты руки и поля держат единый вертикальный формат `5 / 7`: ширина следует из высоты карты, а не наоборот.
- [MDN: длины относительно вьюпорта](https://developer.mozilla.org/en-US/docs/Web/CSS/length#relative_length_units_based_on_viewport) — `100dvh` и `clamp()` с `vh`/`vw`, чтобы шапка, ряды и рука подстраивались под высоту окна.
- [MDN: repeating-linear-gradient()](https://developer.mozilla.org/en-US/docs/Web/CSS/gradient/repeating-linear-gradient) — слоистые полосы досок и волокон дерева на столешнице и рядах без растровых текстур.
- [MDN: box-shadow](https://developer.mozilla.org/en-US/docs/Web/CSS/box-shadow) — несколько `inset`-теней собирают плоскую деревянно-бронзовую раму по краю экрана, фаски и внутренние рамки рядов.

## Карта поля, панель стороны, рука и читаемый текст

- [Hearthstone](https://hearthstone.blizzard.com/) — больше карт в руке, чем помещается в веере: рука показывает окно карт и прокручивается стрелками; при наведении карта раскрывается крупной копией, не перекрывая стол модальным окном.
- [Legends of Runeterra](https://playruneterra.com/) — сторона игрока в одном блоке: портрет-аватар, имя, счётчик силы и стопки руки, колоды и сброса; число карт в руке не дублируется отдельно от стопки.
- [Gwent: The Witcher Card Game](https://www.playgwent.com/) — карточка стороны с аватаром вместо условного значка и общая сила в её панели; погода и допустимый ряд читаются поверх приглушённой текстуры.
- [WAI-ARIA APG: Carousel Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) — окно с кнопками «назад/вперёд» и счётчиком «1–7 из N» для руки: кнопки подписаны, текущее окно озвучивается, фокусная карта возвращается в окно.
- [MDN: filter](https://developer.mozilla.org/en-US/docs/Web/CSS/filter) — `brightness(0.6) blur(2px)` на отдельном фоновом слое ряда: текстура лавы и леса приглушена и размыта, а карты, эмблемы и подписи поверх остаются резкими.
- [MDN: text-shadow](https://developer.mozilla.org/en-US/docs/Web/CSS/text-shadow) — тень букв и тёмные подложки под именем, способностью, меткой ряда и правилом, чтобы текст читался на светлом портрете.
- [MDN: object-fit](https://developer.mozilla.org/en-US/docs/Web/CSS/object-fit) — квадратная аватарка стороны в фаске (`object-fit: cover`) без искажения пропорций.

## 3D-перспектива и объём стола

- [MDN: perspective](https://developer.mozilla.org/en-US/docs/Web/CSS/perspective) — перспектива родителя и точка схода, без которых `rotateX` и `translateZ` остаются плоскими; отсюда наклон столешницы и глубина вынесенных панелей.
- [MDN: transform-style](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-style) — `preserve-3d` держит дочерние слои в одной 3D-сцене, чтобы ряды, медальоны и карты жили на разной глубине.
- [MDN: translateZ()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/translateZ) — вынос медальонов, плашек, стопок и центральной вставки к зрителю; карты на поле стоят почти вертикально контр-наклоном к столу.
- [MDN: rotateY()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotateY) — боковые торцы стола: грань поворачивается вокруг края столешницы и уходит в глубину.
- [MDN: transform-origin](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-origin) — петли торцов по краю столешницы: передняя грань вращается вокруг верхней кромки, боковые — вокруг боковых.
- [Intro to CSS 3D transforms (David DeSandro)](https://3dtransforms.desandro.com/) — приём «коробка из граней»: передняя и боковые грани стола собираются из отдельных слоёв, а не рисуются тенями.
- [Gwent (Witcher Wiki)](https://witcher.fandom.com/wiki/Gwent) — стол с двумя половинами, тремя рядами у каждой стороны, погодой и рукой; отсюда композиция доски как физического предмета и глубокая камера. В текущей «Game 1» рядов четыре (2+2: `melee` и `ranged`), а вид строго сверху без перспективы (⚖️ fullscreen-topdown-table).
- [Gwent: The Witcher Card Game](https://www.playgwent.com/) — экран партии: ряды-лотки, карточки сторон, стопки и рука; отсюда деревянно-бронзовая рама, световое пятно и стоящие карты.
- [Perspective (graphical)](<https://en.wikipedia.org/wiki/Perspective_(graphical)>) — точка схода и сокращение дальних рядов; отсюда глубина камеры и разная подача половин.
- [Diorama (Wikipedia)](https://en.wikipedia.org/wiki/Diorama) — второй прогон: наклонная плоскость и ложная перспектива в компактной сцене; отсюда наклон стола и тёплое световое пятно.
- [Proscenium (Wikipedia)](https://en.wikipedia.org/wiki/Proscenium) — второй прогон: рама сцены, отделяющая действие от зрителя; отсюда тёмная рама стола и виньетка.

## Объёмный туман на WebGL

- [MDN: WebGL API](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API) — WebGL1-контекст, шейдеры, буфер, `viewport()` и полноэкранная отрисовка тумана на canvas ряда.
- [MDN: Adding 2D content to a WebGL context](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/Tutorial/Adding_2D_content_to_a_WebGL_context) — вершинный и фрагментный шейдеры, `a_pos`, varying `v_uv` и `drawArrays` для четырёхугольника во весь ряд.
- [The Book of Shaders: Noise](https://thebookofshaders.com/11/) — value noise, hash и fBm в несколько октав: три слоя тумана с разными масштабами и направлениями дрейфа.
- [The Book of Shaders: Shaping functions](https://thebookofshaders.com/05/) — `smoothstep` и `mix`: плотность, маска краёв ряда, кромочный свет и палитра от глубокой синевы к светлой дымке.
- [MDN: ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) — пересчёт внутреннего разрешения `0.6×` при изменении размеров ряда.
- [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) — пауза шейдера на скрытой вкладке.
- [web.dev: prefers-reduced-motion](https://web.dev/articles/prefers-reduced-motion) — уважение к уменьшенному движению статичным кадром `u_time`.

Рефы выше описывают прежний объёмный WebGL-туман на ряду дальнего боя (`FogCanvas`): он снял прежние запреты WebGL для тумана (записи ⚖️ gwent-unreal-rain-canvas, ⚖️ gwent-row-weather-fields, ⚖️ gwent-hand-fan-and-weather-3d); сейчас `FogCanvas` не импортируется, а активный туман, мороз и ливень рядов рисует 2D canvas `RowWeather` (см. «Веер карт, canvas-погода и ливень», ⚖️ rain-moderate-downpour и ⚖️ weather-cards-beside-leader). На дождь, снег и остальные слои эти рефы не переносятся.

## Живой фон и атмосфера

- [Wallpaper Engine](https://www.wallpaperengine.io/) — живые обои рабочего стола: зацикленное видео на весь экран за интерфейсом, приглушённое виньеткой и тонировкой, чтобы передний план читался.
- [MDN: `<video>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/video) — `muted`, `loop`, `playsinline`, `autoplay` и `poster` для фонового видео без звука и с мгновенным первым кадром.
- [FFmpeg: xfade](https://ffmpeg.org/ffmpeg-filters.html#xfade) — перекрытие первых секунд ролика с его концом, из которого получается бесшовная петля без прыжка на стыке.
- [Gwent: The Witcher Card Game — конструктор колоды (референс владельца)](https://www.playgwent.com/) — тёмная антикварная бронза и глубокий сине-зелёный, кожаная фактура старого фона, приглушённый свет и золотая оплётка панелей; фон поддерживает фракцию и не спорит с картами.
- [Gwent: The Witcher Card Game — экран партии (референс владельца)](https://www.playgwent.com/) — тёмно-коричневый деревянный стол на весь экран: горизонтальные ряды с эмбоссированными иконками и круглыми медальонами силы, тёмные панели сторон с портретом, именем, счётчиками, крупным круглым счётом и статусом «Пас», крупная карта лидера под панелью и активные карты погоды рядом с ней, зелёная колода и красный сброс с числами справа, крестик закрытия, вертикальные карты поля во всю высоту ряда с силой в маленьком гранёном ромбе в углу, который не закрывает арт, и нижняя полоса погоды (в «Game 1» полоса заменена картами погоды рядом с лидером по записи ⚖️ weather-cards-beside-leader). В «Game 1» сейчас четыре ряда (2+2: `melee`/`ranged`) с текстурой дерева `public/table/wood.jpg`, canvas-погодой `RowWeather` (туман на прозрачном ряду, ливень и мороз на дереве, латунно-тёмное оформление боя) и чистыми лицами карт руки и поля.
- [Codrops: Creative CSS & Canvas experiments](https://tympanus.net/codrops/) — каталог приёмов с canvas-частицами, туманом и интерактивом на `requestAnimationFrame`.
- [MDN: Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) — 2D-контекст, `requestAnimationFrame`, `devicePixelRatio` и очистка слушателей.
- [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) — пауза анимации, когда вкладка скрыта.
- [web.dev: prefers-reduced-motion](https://web.dev/articles/prefers-reduced-motion) — уважение к настройке уменьшенного движения статичным фоном.
- [Аврора (Wikipedia)](https://en.wikipedia.org/wiki/Aurora) — волны света на тёмном небе как прообраз плавных световых полос Света.
- [Сумеречные лучи (Wikipedia)](https://en.wikipedia.org/wiki/Crepuscular_rays) — косые лучи сверху вниз как прообраз света Света.
- [Циклорама (Wikipedia)](https://en.wikipedia.org/wiki/Cyclorama) — фон сцены, который задаёт настроение, но не перетягивает внимание с переднего плана.

## Просмотр карты, голоса и горячие клавиши

- [Gwent: The Witcher Card Game — карта Хеймдалля (референс владельца)](https://www.playgwent.com/) — вертикальная карта `5 / 7`: сила в гранёном самоцвете слева сверху, узкая вертикальная лента способности вдоль левого края, крупный арт на всю карту и компактная плашка с именем внизу; в активной «Game 1» карта руки — чистое лицо (крупный арт, медальон силы у героя и имя внизу, без правила, латиницы, ленты способности и плашек ряда/вида), а карта поля — `5:7` во всю высоту ряда с силой в самоцвете в углу, лентой способности и именем; полные правила и лор остаются в крупном просмотре по Q.
- [Hearthstone](https://hearthstone.blizzard.com/) — карта в руке раскрывается целиком при наведении и осмотре; отсюда рука веером и крупный просмотр карты.
- [WAI-ARIA APG: Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) — модальный просмотр карты: `role="dialog"`, `aria-modal`, фокус внутрь, закрытие по Esc и клику по фону.
- [MDN: KeyboardEvent.key](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key) — горячая клавиша Q по `event.key`, без модификаторов и не в полях ввода.
- [MDN: HTMLMediaElement.play()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play) — запуск реплики героя по клику-жесту и тихий перехват отказа автозапуска.
- [Dota 2 Wiki: Juggernaut/Responses](https://dota2.fandom.com/wiki/Juggernaut/Responses) — реплики героя при выборе карты; по этому образцу взяты mp3 для 44 озвученных героев из 53 в `public/voice/` (у девяти новых героев — «Адама Туманного рыцаря», «Королевы Страсти» и семи героев владельца — своих реплик нет; озвучка принадлежит Valve Corporation).

## Лор карт

- [Hearthstone Wiki: Flavor text](https://hearthstone.fandom.com/wiki/Flavor_text) — короткая художественная строка рядом с правилом карты в просмотре коллекции; отсюда отдельный блок «Лор» под механикой, чтобы история не смешивалась с правилами.
- [Gwent: The Witcher Card Game](https://www.playgwent.com/) — карточка карты несёт и механику, и короткий флавор о персонаже или событии; отсюда лор у каждой карты, включая особые.
- [Dota 2: Heroes](https://www.dota2.com/heroes) — первоисточник характеров и историй героев: имена, стороны и узнаваемые черты; 44 героя взяты из Dota 2, а новые «Адам Туманный рыцарь» и «Королева Страсти» — герои владельца по мотивам Абаддона и Королевы Боли; семь новых героев владельца (`anti-mage`, `faceless-void`, `child-of-aisrak`, `rebel-knight`, `demon-of-shadow`, `terrorblade`, `magnotaur`) — отдельные карты по присланным артам и мотивам Dota 2.
- [Dota 2 Wiki](https://dota2.fandom.com/wiki/Dota_2_Wiki) — статьи о лоре героев для сверки фактов и деталей; тексты в игре — собственные короткие пересказы, не цитаты.
- [Flavor text (Wikipedia)](https://en.wikipedia.org/wiki/Flavor_text) — второй прогон: короткая подпись-настроение при инструкции встречается и вне карточных игр (музейные таблички, упаковки, подписи к экспонатам); её задача — дать мир, не мешая пользоваться предметом.

## Оплётка карт в духе Hearthstone

- [Hearthstone](https://hearthstone.blizzard.com/) — узнаваемая рама карты: портрет в металлической фаске, гранёный камень силы в углу, лента имени поверх края портрета, утопленная панель правила и резные углы; оплётка держит карту как физический предмет и не мешает читать имя и правило (внутренняя рама удалена записью ⚖️ card-frames-removed-all, остались внешняя рамка, самоцветы и ленты имён).
- [Hearthstone Wiki: Card](https://hearthstone.fandom.com/wiki/Card) — анатомия карты: рамка, портрет, лента имени, камень силы, текст правила, редкость и набор; отсюда раскладка слоёв: рама по краю, самоцвет силы поверх рамы, лента имени поверх стыка портрета и текста.
- [MDN: border-image](https://developer.mozilla.org/en-US/docs/Web/CSS/border-image) — 9-slice рамка одним изображением: углы фиксированные, стороны тянутся, центр прозрачен; так собраны панели и кнопки интерфейса (`public/frames/panel-frame.svg`), а внутренняя рама карт `.card-frame` с `hs-card-frame.*` удалена записью ⚖️ card-frames-removed-all — у карт остаётся только внешняя рамка, погодные арты чистые `-full.jpeg`.
- [Dota 2](https://www.dota2.com/) — строгие гранёные металлические панели и самоцветы: фаски и углы рамы без мягких свечений, в одном характере со столом.

## Производительность 60 fps

- [web.dev: Stick to compositor-only properties and manage layer count](https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count) — анимировать только `transform` и `opacity`, не трогать на каждом кадре `box-shadow`, `filter`, `border-image` и раскладку; отдельный композиторный слой только для того, что действительно движется.
- [MDN: will-change](https://developer.mozilla.org/en-US/docs/Web/CSS/will-change) — подсказка браузеру для реально анимируемого слоя карты и листа, а не постоянный атрибут всех карт (иначе растут память и число слоёв).
- [MDN: Using CSS containment](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Using_CSS_containment) — ограничить перерисовку и раскладку картой/сеткой/листом, чтобы наведение и переворот не задевали соседей и книгу.
- [MDN: Animation performance and frame rate](https://developer.mozilla.org/en-US/docs/Web/Performance/Animation_performance_and_frame_rate) — бюджет кадра 60 fps (16,7 мс), замеры через `requestAnimationFrame` и пороги p95/длинных кадров из [perf.md](../docs/perf.md).

## Музыка меню и звук

- [MDN: HTMLAudioElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLAudioElement) и [Audio()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLAudioElement/Audio) — готовый трек играет через `new Audio("/music/menu.mp3")`: `loop = true` зацикливает его без таймера, `preload = "auto"` готовит файл заранее, `volume` задаёт громкость 0.55, `pause()` без сброса `currentTime` сохраняет место для возврата из боя.
- [MDN: HTMLMediaElement: loop](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/loop) и [volume](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/volume) — бесконечный повтор трека меню и приглушение под реплики героев до 35%.
- [MDN: Autoplay guide for media and Web Audio APIs](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay) — запуск только по клику-жесту, тихий перехват отказа `play()` и повторная попытка по первому `pointerdown` или `keydown`.
- [Ducking (Wikipedia)](https://en.wikipedia.org/wiki/Ducking) — приглушение музыки под голос: в кино и на радио диалог всегда звучит поверх музыкальной подложки; отсюда музыка меню уходит на 35% на время реплики героя.
- [MDN: aria-pressed](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-pressed) — переключатель музыки меню остаётся кнопкой с состоянием и доступным именем, даже когда показывает только компактную иконку-ноту `♪` с диагональной чертой в выключенном виде.
- [Hearthstone](https://hearthstone.blizzard.com/) и [Gwent](https://www.playgwent.com/) — музыка меню как отдельная спокойная тема, не звучащая в партии: после «В БОЙ!» остаются только реплики героев, чтобы чтение карт не спорило со звуком.

## Короткие SFX карт

- [MDN: HTMLAudioElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLAudioElement) и [Audio()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLAudioElement/Audio) — `playSfx` в `src/lib/sfx.ts` держит кэш готовых `public/sound/card-draw.mp3`, `card-place.mp3` и `page-flip.wav`, сбрасывает `currentTime` перед повтором, глушит ошибки и ограничивает частоту анти-спамом 25–70 мс.
- [MDN: Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) и [OscillatorNode](https://developer.mozilla.org/en-US/docs/Web/API/OscillatorNode) — тихий синтез паса и запасной сигнал, если `HTMLAudioElement.play()` отклонён: `AudioContext`, `createOscillator()`, `createGain()`, короткая огибающая и `resume()` после жеста пользователя.

## Анимации карт и `framer-motion`

- [Motion for React (framer-motion)](https://motion.dev/) — `motion.div` с `whileTap` и `transition` для карт руки и `AnimatePresence` для коротких эффектов: отсюда `HandFan`, `BoardRowWave` в `game-board.tsx` и пресеты `src/lib/motion.ts` (`duration`, `ease`, `spring`).
- [Motion: Layout animations](https://motion.dev/docs/react-layout-animations) — общий `layoutId` карты в руке и на поле для плавного перехода при выходе карты; `prefers-reduced-motion: reduce` отключает анимации, а расчёт силы остаётся мгновенным.
- [web.dev: prefers-reduced-motion](https://web.dev/articles/prefers-reduced-motion) — `useReducedMotion`/`matchMedia` в картах, листе книги и canvas-погоде: при уменьшенном движении только статичные кадры и короткие переходы.

## Веер карт, canvas-погода и ливень

- [MDN: CanvasRenderingContext2D](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D) — 2D-контекст `RowWeather` и запасной `WeatherScene`: `save()`/`restore()`, `globalAlpha`, `globalCompositeOperation = "screen"`, `lineWidth`, `shadowBlur`, `ellipse()` для кругов на воде и дуг ряби.
- [MDN: CanvasRenderingContext2D.createLinearGradient()](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/createLinearGradient) и [createRadialGradient()](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/createRadialGradient) — мокрый отблеск внизу ряда, вспышка молнии, свечение струй и мягкие спрайты облаков/капель.
- [MDN: ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) — пересчёт размеров canvas-сцены ряда и DPR при изменении раскладки; [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) ставит анимацию на паузу на скрытой вкладке.
- [MDN: Window.matchMedia()](https://developer.mozilla.org/en-US/docs/Web/API/Window/matchMedia) — `prefers-reduced-motion: reduce` рисует один статичный кадр `RowWeather`/`WeatherScene` и отключает анимации карт.
- [MDN: strokeStyle](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/strokeStyle), [shadowBlur](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/shadowBlur) и [globalCompositeOperation](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation) — сине-серый ливень умеренной яркости на дереве (запись ⚖️ rain-moderate-downpour, сменившая пересвет ⚖️ rain-bright-on-wood): струи без белых ядер, `source-over`, лёгкое свечение только у ближних капель, полоса мокрого отблеска не ярче `0.08`, редкая одиночная молния с заливкой `0.25 * flashEnergy`; сине-серая палитра ливня подменяется только локально в `RowWeather`. Туман по записи ⚖️ weather-cards-beside-leader, наоборот, посветлел прямо в `themeFor` и рисуется плотнее без `screen`: 36 клочьев, `globalAlpha` атмосферы `0.85`, только `source-over`, а ряд под туманом остаётся прозрачным без деревянной подложки.

**История рефов.** Прежние 3D/CSS-слои погоды (`translateZ`, `perspective-origin`, `repeating-conic-gradient`, `@keyframes`), слой `.row-frost-layer` и WebGL-туман `FogCanvas` заменены 2D canvas-сценой `RowWeather`; строки ниже о них оставлены как история и в активном экране не используются.

- [Gwent: The Witcher Card Game — рука веером (референс владельца)](https://www.playgwent.com/) — карты в руке слегка перекрывают друг друга и стоят большим наклоном веера; карта под мышкой поднимается и подсвечивается, остальные остаются на месте.
- [Gwent: погодные карты (Biting Frost)](https://gwent.fandom.com/wiki/Biting_Frost) — погодные карты живут атмосферным эффектом в самом арте: мороз, туман и дождь читаются как погода, а не только как значок и подпись.
- [MDN: transform-function rotate()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotate) — наклон карт веера вокруг нижнего края и выравнивание карты в ноль при наведении.
- [MDN: transform-function translate()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/translate) — подъём карты при наведении и дуга веера для крайних карт.
- [MDN: background-position](https://developer.mozilla.org/en-US/docs/Web/CSS/background-position) — бесконечный бесшовный ход снежинок, струй дождя, полос тумана и искр: слой с повторяющимися градиентами сдвигается по циклу без новых элементов.
- [MDN: repeating-conic-gradient()](https://developer.mozilla.org/en-US/docs/Web/CSS/gradient/repeating-conic-gradient) — вращающиеся лучи солнца в запасной 3D-сцене «Ясной погоды».
- [MDN: @keyframes](https://developer.mozilla.org/en-US/docs/Web/CSS/@keyframes) — циклические анимации частиц, дрейфа облаков, пульса свечения и вспышки молнии; при `prefers-reduced-motion: reduce` все они выключаются.
- [MDN: transform-style](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-style) и [MDN: translateZ()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/translateZ) — слои неба, облаков, частиц и свечения на разной глубине внутри 3D-сцены погоды.
- [MDN: perspective-origin](https://developer.mozilla.org/en-US/docs/Web/CSS/perspective-origin) — точка схода, которую можно медленно двигать в `@keyframes`: ближние слои погоды смещаются сильнее дальних, и глубина читается в движении.
- [Gwent: погодные эффекты поверх рядов](https://gwent.fandom.com/wiki/Biting_Frost) — в бою погода — это не только значок и синяя накидка, а туман, дождь или мороз, проходящие по всей линии ряда поверх карт; отсюда поля погоды `.row-weather` на рядах и слой ледяной кромки `.row-frost-layer` у замороженного ряда ближнего боя.
- [MDN: mix-blend-mode](https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode) — наложение `screen` растворяет чёрный фон панорамы инея и складывает ледяную кромку с деревом ряда.
- [MDN: background-size](https://developer.mozilla.org/en-US/docs/Web/CSS/background-size) — `auto 100%` с `repeat-x` повторяет широкую панораму кристаллов по ряду, сохраняя их пропорции, а `100% 100%` растягивает кромку инея на всю доску.
- [Unreal Engine: Niagara Visual Effects System](https://dev.epicgames.com/documentation/en-us/unreal-engine/niagara-visual-effects-system-in-unreal-engine) — объёмный дождь из частиц: несколько планов капель с глубиной резкости, брызги у поверхности, мгла и вспышка молнии; отсюда сцена `RainCanvas` вместо плоских полос (сейчас её роль в активном экране выполняет `RowWeather`), а по записи ⚖️ battle-polish-music-return струи косые (4–7°): дальние тонкие, короткие и медленные, ближние крупные, длинные и быстрые, брызги только в нижней трети.
- [MDN: Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) — 2D-canvas с циклом кадров, `devicePixelRatio` и `requestAnimationFrame`: на нём работают `RowWeather` и запасная `WeatherScene` (прежний `RainCanvas` не импортируется).
- [Gwent: погодные карты (Biting Frost)](https://gwent.fandom.com/wiki/Biting_Frost) — погодные карты читаются как погода в самом арте: у восьми особых карт готовый полноформатный арт, на ряду активную погоду рисует canvas-сцена `RowWeather` (мороз, туман, глобальный ливень), а активные карты погоды висят карточками рядом с лидером стороны (⚖️ weather-cards-beside-leader).

## Карты поля как в Gwent

- [Gwent: The Witcher Card Game — доска боя (референс владельца)](https://www.playgwent.com/) — карты в рядах стоят вертикально на всю высоту ряда и собраны по центру плотно, почти без зазора; сила — в маленьком гранёном самоцвете-ромбе в левом верхнем углу карты, который закрывает только угол и не мешает читать арт; имя — компактной подписью внизу, а полный текст остаётся в просмотре.
- [Gwent Homecoming — доска боя, кадр TechRaptor](https://techraptor.net/sites/default/files/imports/2018/10/gwent-homecoming-preview-3.png) — карты заполняют высоту ряда от рамки до рамки, арт во весь лист, сила — цветной ромб в углу, между картами узкий зазор.
- [Gwent Homecoming — доска боя, кадр Team Leviathan Gaming](https://teamleviathangaming.com/wp-content/uploads/2020/04/homecoming-board.jpg) — та же раскладка сбоку: вертикальные карты во всю высоту ряда, плотная группа по центру, угол силы не перекрывает портрет.

## Содержание

- [Dota 2](https://www.dota2.com/) — герои и две стороны, Radiant и Dire; в текущей «Game 1» герои делятся на два ряда — ближний бой (`melee`) и дальний бой (`ranged`), осада убрана записью `9c759e6` вместе с двумя рядами на столе.

## Рука и счёт за пределами софта

- [Веер карт в руке (бридж, покер)](<https://en.wikipedia.org/wiki/Hand_(cards)>) — карты перекрывают друг друга и раскрываются при наведении; рука растёт от центра к краям.
- [Счёт по сетам в теннисе](https://en.wikipedia.org/wiki/Tennis_scoring_system) — у матча отдельный счёт по раундам-сетам и отдельный счёт текущего раунда.

## Android, касания и компактный ландшафт

- [@tailwindcss/turbopack (npm)](https://www.npmjs.com/package/@tailwindcss/turbopack) — штатный загрузчик Tailwind v4 для Turbopack: `turbopack.rules["*.css"] = { loaders: ["@tailwindcss/turbopack"], as: "*.css" }` в `next.config.ts`; без него утилиты Tailwind не попадают в собранный CSS.
- [Capacitor: System Bars](https://capacitorjs.com/docs/apis/system-bars) — плагин системных баров: `insetsHandling: "native"` оставляет `env(safe-area-inset-*)` в WebView, `initialViewportFitValueHint: "cover"` подсказывает `viewport-fit=cover` до загрузки страницы, а `StatusBar.overlaysWebView` кладёт контент под бары.
- [Capacitor: App](https://capacitorjs.com/docs/apis/app) — событие `backButton` (`App.addListener`) для аппаратной/жестовой кнопки «Назад» на Android: им закрываются просмотр, выбор, правила, партия и меню по очереди, вплоть до `App.exitApp()`.
- [Android Developers: Edge-to-edge](https://developer.android.com/develop/ui/views/layout/edge-to-edge) и [Display cutouts](https://developer.android.com/develop/ui/views/layout/display-cutout) — `enableEdgeToEdge`, скрытие баров свайпом и отступы под вырез и скругления через `WindowInsets`/safe area, чтобы интерфейс не заходил под системные элементы.
- [MDN: viewport meta](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport) и [MDN: env()](https://developer.mozilla.org/en-US/docs/Web/CSS/env) — `width=device-width, initial-scale=1, viewport-fit=cover` и `env(safe-area-inset-*)` с запасным `0px` (и переменными `--safe-area-inset-*` для режима `css`).
- [Material Design: Window size classes](https://m3.material.io/foundations/layout/applying-layout/window-size-classes) — компактная высота (< 480–520 dp) в ландшафте требует отдельной раскладки: компактные отступы, внутренняя прокрутка рабочих областей и закреплённые нижние действия вместо сжатия десктопного разворота.
- [W3C WCAG 2.5.5: Target Size (Enhanced)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) и [Material: Accessibility](https://m3.material.io/foundations/accessible-design/accessibility-basics) — цели касания не меньше 44×44 CSS px (48 dp в Material), чтобы кнопки «Пас», «Осмотр», вкладки и закрытие оверлеев надёжно нажимались пальцем.
- [MDN: touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action) и [MDN: pointer](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/pointer) — `touch-action: manipulation` убирает задержку 300 мс и случайный зум двойным тапом, а `@media (hover: none), (pointer: coarse)` заменяет залипающий hover на `:active`-отдачу.
- [MDN: viewport-percentage lengths](https://developer.mozilla.org/en-US/docs/Web/CSS/length#dvh) — `100dvh` вместо `100vh` в компактном ландшафте, чтобы высота следовала видимой области WebView при появлении и скрытии системных баров.

## RTS-карта путешествий, туман войны и экономика похода

- [Heroes of Might and Magic III (Wikipedia)](https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_III) — приключенческая карта с конечными точками движения, видимыми и скрытыми объектами, ресурсами на местности и точками интереса, которые открываются по мере разведки; отсюда RTS-слой «Передышка»: карта узлов с дорогами, лимит шага (свечи/провизия/пошлина), туман войны и одноразовые объекты-узлы.
- [Slay the Spire (Wikipedia)](https://en.wikipedia.org/wiki/Slay_the_Spire) — ветвящаяся карта пути с заранее неизвестными типами узлов и выбором развилки; отсюда скрытые до разведки типы узлов (рубашки-карты в тумане), развилки и требования финального узла (улики).
- [Gwent: Thronebreaker — The Witcher Tales (Wikipedia)](https://en.wikipedia.org/wiki/Thronebreaker:_The_Witcher_Tales) — стратегическая карта мира между карточными боями: передвижение отряда, ресурсы, лагеря, встречи и сюжетные выборы, ведущие к боям; отсюда связка «узел карты → карточная партия → итог и возврат на карту» и моральные выборы событий.
- [Darkest Dungeon (Wikipedia)](https://en.wikipedia.org/wiki/Darkest_Dungeon) — походные припасы (факелы, провизия) как расходуемый ресурс, который тратится на шагах и восполняется в лагере за золото; отсюда свечи и провизия, ночлег в таверне за 6 золота и костёр с одноразовым отдыхом.
- [Fog of war (Wikipedia)](https://en.wikipedia.org/wiki/Fog_of_war) — неразведанная территория скрыта, а разведка открывает только соседние клетки; отсюда раскрытие узла и его соседей при входе и счётчик «Открыто N из 21».
- [WAI-ARIA APG: Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) — `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, закрытие по Esc и клику по подложке для окон базара, алтаря и событий.
- [MDN: prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) — отключение переходов карты и узлов при уменьшенном движении; движение только `transform`/`opacity`.

## HoMM-карта этапа 3: изометрия, ориентиры и фигурка героя

- [Heroes of Might and Magic III (Wikipedia)](https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_III) и [Heroes of Might and Magic V (Wikipedia)](https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_V) — приключенческая карта в наклонной изометрии с объёмными ориентирами (замки, шахты, алтари, лагеря), фишкой героя-всадника на дороге и туманом на неразведанных участках; отсюда псевдо-3D ракурс `.travel-world`, SVG-ориентиры `TravelLandmark`, всадник `TravelHeroToken` и каменные тракты вместо плоских линий.
- [Isometric projection (Wikipedia)](https://en.wikipedia.org/wiki/Isometric_projection) — аксонометрия с наклонными осями и сокращением глубины; отсюда `projectTravelPoint` (1000×640, наклон осей) и расстановка узлов, регионов и дорог по спроецированным координатам.
- [Axonometric projection (Wikipedia)](https://en.wikipedia.org/wiki/Axonometric_projection) — второй прогон: объёмная сцена читается без перспективного схождения, как чертёж-разрез или диорама; отсюда плоская камера с `scale()` и следованием за героем вместо 3D-движка.
- [Oregon Trail (Wikipedia)](<https://en.wikipedia.org/wiki/The_Oregon_Trail_(1971_video_game)>) — второй прогон: в походе между стоянками есть привал/отдых, который восстанавливает силы и тратит припасы; отсюда «Передышка у дороги» (+2 силы, +1 свеча, +1 провизия, раз на узел) как страховка от тупика при нуле сил.
- [MDN: Element.animate()](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate) — Web Animations API для прохода фишки по тракту (дуга с подъёмом на середине, `transform`, ~560 мс) с отключением при `prefers-reduced-motion`.
- [MDN: CSS transforms](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transforms/Using_CSS_transforms) и [MDN: transform-origin](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-origin) — зум камеры `.travel-camera` через `translate()`/`scale()` вокруг центра и плавное следование за текущим узлом при `zoom > 1`.
- [WAI-ARIA APG: Tooltip Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/) и [MDN: role="tooltip"](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tooltip_role) — подсказка `.travel-tooltip` с `role="tooltip"` по наведению и фокусу узла: имя, тип, регион, угроза, описание, награда и расплата (`getTravelNodeStakes`), шанс засады (`ambushChance`), цена шага или причина блокировки.
- [MDN: Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) — синхронное хранилище браузера для `game1.travel` и `game1.menu-profile`: каждое действие панели (шаг «Идти», ночлег, покупка, выбор) сразу пишется в `localStorage`, а `sanitizeTravelState` чинит устаревший старт у таверны.
- [Darkest Dungeon (Wikipedia)](https://en.wikipedia.org/wiki/Darkest_Dungeon) — второй прогон: игрок заранее видит цену и награду комнаты/события до входа; отсюда награда, расплата и шанс засады в тултипе каждого открытого узла и явная кнопка «Идти (стоимость: 1 свеча / 1 сила)» вместо скрытого перехода по клику.
- [MDN: WheelEvent](https://developer.mozilla.org/en-US/docs/Web/API/WheelEvent) и [MDN: addEventListener (passive)](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#passive) — нативный не-пассивный слушатель `wheel` на вьюпорте карты для плавного зума колесом мыши (100–200%) с `preventDefault`, без прокрутки страницы и без `filter`.
- [web.dev: Animations and performance](https://web.dev/articles/animations-guide) и [MDN: prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) — анимации только `transform`/`opacity` на композитных слоях, ограничение числа частиц и LOD для далёких ориентиров; при уменьшенном движении все эффекты выключаются.
- [Heroes of Might and Magic III: adventure map](https://heroesofmightandmagic.fandom.com/wiki/Adventure_Map) — второй прогон по рельефу и туману: органичные биомы с реками, болотами, горными грядами и естественными границами, объёмные дороги с огнями, облака тумана войны и постепенное проявление карты по мере приближения героя; отсюда `organicBlobPath`, река/болото, гряды Перевала, дымка по дистанции и миникарта с легендой из 8 пунктов.

## Магазин, коллекция, крафт и улучшения этапа 4

- [Hearthstone: Crafting (Hearthstone Wiki)](https://hearthstone.fandom.com/wiki/Crafting) — дубликаты карт разбираются в пыль (эссенцию), а пыль тратится на крафт нужной карты; отсюда продажа дубликатов за эссенцию, крафт «2 одинаковые + эссенция» и «Сделка с торговцем» 2 → 1 другой редкости.
- [Hearthstone: Card pack (Hearthstone Wiki)](https://hearthstone.fandom.com/wiki/Card_pack) — бустер из пяти карт с гарантированной редкостью и покупка наборов за золото; отсюда два бустера «Набор странника» (редкая гарантия) и «Набор Ночи» (эпическая гарантия) и цена слотов по редкости.
- [Slay the Spire: Rest Site (Fandom)](https://slay-the-spire.fandom.com/wiki/Rest_Site) — улучшение карты на привале меняет её характеристики и заметно выделяет улучшенную версию в коллекции; отсюда ступени I → II → III, выбор пути силы или стоимости и рамки бронза → нефрит/золото → живой корень/тёмный кристалл.
- [Gwent: The Witcher Card Game — коллекция и рецепты (Wikipedia)](https://en.wikipedia.org/wiki/Gwent:_The_Witcher_Card_Game) — коллекция с редкостями, наборы и косметические элементы профиля; отсюда отдельное хранение владения/косметики в `game1.collection` без блокировки сборки колоды.
- [WAI-ARIA APG: Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) — модальные окна магазина и коллекции с `role="dialog"`, `aria-modal`, закрытием Esc и кликом по фону; отсюда `EconomyShop`, `TravelMerchantShop` и `EconomyBookTools`.

Что общего у сильных: каждый донор решает одну задачу и не тащит лишнего. Gwent даёт решение «играть или пасовать», погоду, особые карты ряда, сборку колоды из выбранной фракции, флавор в карточке, а карты поля — вертикальными во всю высоту ряда, плотно и по центру, с силой в маленьком гранёном самоцвете-ромбе в углу, который не закрывает арт, Hearthstone — руку, которая физически лежит перед игроком, выбор героя-класса, колоду из предложенных карт, крупный осмотр карты с отдельной строкой флавора, резную раму и музыку, которая уступает голосам, Dota 2 — узнаваемых героев, две стороны, строгие металлические панели, реплики героев и их истории, веер карт — форму руки, счёт по сетам — отдельную шкалу раундов, плотные текстуры и рамки — ощущение старинной фэнтезийной колоды, игровые шрифты с кириллицей — характер заголовков при читаемом тексте, WAI-ARIA — поведение модального просмотра по Q, а живой фон, как циклорама, задаёт настроение сцены и следует за выбранной стороной; Gwent, диорама и сцена-коробка дают физический стол с рамой, торцами и врезными рядами, который держит взгляд на картах, а не на фоне; цифровые карточные столы (Runeterra, Marvel Snap) и настольный вид сверху (Tabletop Simulator) дают полноэкранную раскладку без перспективы, где ряды и карты читаются сразу, а рука лежит поверх нижнего края; HTMLAudioElement, гайд по автозапуску, ducking и aria-pressed дают музыку меню из присланного трека, которая стартует только в меню, уступает репликам героев и молчит в бою; WebGL, Book of Shaders и ResizeObserver дают объёмный fBm-туман на ряду дальнего боя, который остаётся лёгким и уважает reduced motion. Сейчас активная погода ряда — 2D canvas `RowWeather` (мороз, посветлевший туман и сине-серый ливень умеренной яркости на дереве по записям ⚖️ rain-moderate-downpour и ⚖️ weather-cards-beside-leader), активные карты погоды показаны рядом с лидером (⚖️ weather-cards-beside-leader), карта руки имеет чистое лицо, а `framer-motion` и Web Audio отвечают за анимации карт и короткие SFX; история WebGL-тумана и 3D-погоды остаётся в рефах выше.
