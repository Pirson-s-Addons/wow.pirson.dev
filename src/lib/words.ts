// The words of the frame every page shares (header, side menu, footer), in the atlas's ten languages. The rest of the
// site speaks English and Spanish only, so from the other eight its links lead to English pages.
import type { Lang } from './atlas/i18n';

interface Words {
	dungeons: string;
	map: string;
	social: string;
	signIn: string;
	profile: string;
	site: string; // the main navigation's name for screen readers
	here: string; // the breadcrumbs'
	skip: string;
	topAddons: string;
	seeAll: string;
	help: string;
	install: string;
	discord: string;
	privacy: string;
	cookies: string;
	fan: string;
	inGame: string; // over the name of the addon that does the same inside the game
}
export const WORDS: Record<Lang, Words> = {
	en: { dungeons: 'Dungeons', map: 'Map', social: 'Social', signIn: 'Sign in', profile: 'Profile', site: 'Site', here: 'Breadcrumbs', skip: 'Skip to content', topAddons: 'Most used addons', seeAll: 'See all', help: 'Help', install: 'How to install an addon', discord: 'Discord: bugs and ideas', privacy: 'Privacy', cookies: 'Cookie settings', fan: 'Fan-made site and addons. Not affiliated with or endorsed by Blizzard Entertainment. World of Warcraft and Warcraft are trademarks of Blizzard Entertainment, Inc.', inGame: 'Also inside the game' },
	es: { dungeons: 'Mazmorras', map: 'Mapa', social: 'Redes', signIn: 'Entrar', profile: 'Perfil', site: 'Sitio', here: 'Estás en', skip: 'Saltar al contenido', topAddons: 'Addons más usados', seeAll: 'Ver todos', help: 'Ayuda', install: 'Cómo instalar un addon', discord: 'Discord: bugs e ideas', privacy: 'Privacidad', cookies: 'Ajustes de cookies', fan: 'Web y addons hechos por un fan. Sin relación ni respaldo de Blizzard Entertainment. World of Warcraft y Warcraft son marcas de Blizzard Entertainment, Inc.', inGame: 'También dentro del juego' },
	de: { dungeons: 'Dungeons', map: 'Karte', social: 'Social', signIn: 'Anmelden', profile: 'Profil', site: 'Website', here: 'Du bist hier', skip: 'Zum Inhalt springen', topAddons: 'Beliebteste Addons', seeAll: 'Alle ansehen', help: 'Hilfe', install: 'Ein Addon installieren', discord: 'Discord: Fehler und Ideen', privacy: 'Datenschutz', cookies: 'Cookie-Einstellungen', fan: 'Website und Addons von einem Fan. Keine Verbindung zu Blizzard Entertainment. World of Warcraft und Warcraft sind Marken von Blizzard Entertainment, Inc.', inGame: 'Auch im Spiel' },
	fr: { dungeons: 'Donjons', map: 'Carte', social: 'Réseaux', signIn: 'Connexion', profile: 'Profil', site: 'Site', here: 'Vous êtes ici', skip: 'Aller au contenu', topAddons: 'Addons les plus utilisés', seeAll: 'Tout voir', help: 'Aide', install: 'Installer un addon', discord: 'Discord : bugs et idées', privacy: 'Confidentialité', cookies: 'Réglages des cookies', fan: 'Site et addons créés par un fan. Sans lien avec Blizzard Entertainment. World of Warcraft et Warcraft sont des marques de Blizzard Entertainment, Inc.', inGame: 'Aussi dans le jeu' },
	it: { dungeons: 'Spedizioni', map: 'Mappa', social: 'Social', signIn: 'Accedi', profile: 'Profilo', site: 'Sito', here: 'Sei qui', skip: 'Vai al contenuto', topAddons: 'Addon più usati', seeAll: 'Vedi tutti', help: 'Aiuto', install: 'Installare un addon', discord: 'Discord: bug e idee', privacy: 'Privacy', cookies: 'Impostazioni dei cookie', fan: 'Sito e addon creati da un fan. Nessun legame con Blizzard Entertainment. World of Warcraft e Warcraft sono marchi di Blizzard Entertainment, Inc.', inGame: 'Anche dentro il gioco' },
	pt: { dungeons: 'Masmorras', map: 'Mapa', social: 'Redes', signIn: 'Entrar', profile: 'Perfil', site: 'Site', here: 'Você está em', skip: 'Ir para o conteúdo', topAddons: 'Addons mais usados', seeAll: 'Ver todos', help: 'Ajuda', install: 'Como instalar um addon', discord: 'Discord: bugs e ideias', privacy: 'Privacidade', cookies: 'Configurações de cookies', fan: 'Site e addons feitos por um fã. Sem vínculo com a Blizzard Entertainment. World of Warcraft e Warcraft são marcas da Blizzard Entertainment, Inc.', inGame: 'Também dentro do jogo' },
	ru: { dungeons: 'Подземелья', map: 'Карта', social: 'Соцсети', signIn: 'Войти', profile: 'Профиль', site: 'Сайт', here: 'Вы здесь', skip: 'К содержанию', topAddons: 'Популярные аддоны', seeAll: 'Все аддоны', help: 'Помощь', install: 'Как установить аддон', discord: 'Discord: ошибки и идеи', privacy: 'Конфиденциальность', cookies: 'Настройки cookie', fan: 'Сайт и аддоны сделаны фанатом. Не связаны с Blizzard Entertainment. World of Warcraft и Warcraft — товарные знаки Blizzard Entertainment, Inc.', inGame: 'То же самое в игре' },
	ko: { dungeons: '던전', map: '지도', social: '소셜', signIn: '로그인', profile: '프로필', site: '사이트', here: '현재 위치', skip: '본문으로 건너뛰기', topAddons: '인기 애드온', seeAll: '모두 보기', help: '도움말', install: '애드온 설치 방법', discord: 'Discord: 버그와 아이디어', privacy: '개인정보', cookies: '쿠키 설정', fan: '팬이 만든 사이트와 애드온입니다. Blizzard Entertainment와 관련이 없습니다. World of Warcraft와 Warcraft는 Blizzard Entertainment, Inc.의 상표입니다.', inGame: '게임 안에서도 사용' },
	zh: { dungeons: '地下城', map: '地图', social: '社交', signIn: '登录', profile: '个人资料', site: '网站', here: '当前位置', skip: '跳到内容', topAddons: '热门插件', seeAll: '查看全部', help: '帮助', install: '如何安装插件', discord: 'Discord：错误与建议', privacy: '隐私', cookies: 'Cookie 设置', fan: '由玩家制作的网站和插件，与 Blizzard Entertainment 无关。World of Warcraft 和 Warcraft 是 Blizzard Entertainment, Inc. 的商标。', inGame: '游戏内也可使用' },
	tw: { dungeons: '地城', map: '地圖', social: '社群', signIn: '登入', profile: '個人資料', site: '網站', here: '目前位置', skip: '跳到內容', topAddons: '熱門插件', seeAll: '查看全部', help: '說明', install: '如何安裝插件', discord: 'Discord：錯誤與建議', privacy: '隱私', cookies: 'Cookie 設定', fan: '由玩家製作的網站與插件，與 Blizzard Entertainment 無關。World of Warcraft 與 Warcraft 是 Blizzard Entertainment, Inc. 的商標。', inGame: '遊戲內也能使用' },
};
