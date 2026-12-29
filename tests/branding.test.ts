import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

test('the app header keeps the brand name without duplicating the mascot', () => {
  const app = read('src/App.tsx');
  const common = read('src/components/common.tsx');
  const header = read('src/features/personalization/HeaderComposition.tsx');
  const secondaryPages = read('src/features/navigation/SecondaryPages.tsx');
  const css = read('src/styles.css');
  assert.ok(header.includes('brand-title">Hornys <span className="azure-script" aria-label="Azure">'));
  assert.ok(header.includes('className="azure-latin-z"'));
  assert.ok(header.includes('aria-label="z"'));
  assert.ok(!css.includes('@import "@fontsource/allura/400.css";'));
  assert.ok(css.includes('@import "@fontsource/lobster/400.css";'));
  assert.ok(css.includes('.azure-script::after'));
  assert.ok(css.includes('.azure-heart'));
  assert.ok(css.includes('.azure-latin-z path'));
  assert.ok(css.includes('transform:translateY(.09em)'));
  assert.ok(css.includes('margin-inline:.08em .08em;padding:0 .32em .20em 0'));
  assert.ok(css.includes('.brand-title{'));
  assert.ok(css.includes('font-family:system-ui,-apple-system,"Segoe UI",sans-serif'));
  assert.ok(css.includes('font-style:italic;font-weight:700'));
  assert.ok(css.includes('font-style:normal;font-weight:600'));
  assert.ok(css.includes('font-family:"Dancing Script",cursive'));
  assert.ok(css.includes('font-size:1.68em'));
  assert.ok(!app.includes('brand-mascot') && !app.includes('hornys-mascot.png'));
  assert.ok(common.includes("eyebrow='Раздел'"));
  assert.ok(secondaryPages.includes('{packageInfo.version} · стабильная версия'));
  assert.ok(!app.includes('Project HQ'));
});

test('web and Android metadata use the official product name', () => {
  const html = read('index.html');
  const capacitor = read('capacitor.config.ts');
  const pkg = JSON.parse(read('package.json'));
  assert.ok(html.includes('<title>Hornys Azure Manager</title>'));
  assert.ok(capacitor.includes("appId: 'com.personal.hornysazuremanager'"));
  assert.equal(pkg.name, 'hornys-azure-manager');
  assert.equal(pkg.version, '1.2.22');
  assert.equal(pkg.androidVersionCode, 130);
});

test('the brand mascot is a square transparent PNG asset', () => {
  const path = 'public/hornys-mascot.png';
  assert.equal(existsSync(path), true);
  const png = readFileSync(path);
  assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10]);
  assert.equal(png.readUInt32BE(16), 256);
  assert.equal(png.readUInt32BE(20), 256);
  assert.equal(png[25], 3);
  assert.notEqual(png.indexOf(Buffer.from('tRNS')), -1);
});

test('Android launcher generation replaces template icons and respects adaptive safe zone', () => {
  const script = read('scripts/generate-android-icon.py');
  const workflow = read('.github/workflows/android-apk.yml');
  const pkg = JSON.parse(read('package.json'));
  assert.ok(script.includes('mascot.getchannel("A").getbbox()'));
  assert.ok(script.includes('candidates = (res_dir / folder, res_dir / f"{folder}-v4")'));
  assert.ok(script.includes('existing = [path for path in candidates if path.exists()]'));
  assert.ok(script.includes('chosen_dirs[folder] = target_dir'));
  assert.ok(script.includes('target_width = round(size * 0.66)'));
  assert.ok(script.includes('scale = max_side / max(mascot.width, mascot.height)'));
  assert.ok(script.includes('def verify_legacy_artwork_size(art):'));
  assert.ok(script.includes('MIN_LEGACY_ARTWORK_OCCUPANCY = 0.72'));
  assert.ok(!script.includes('art.thumbnail((820, 820)'));
  assert.ok(script.includes('image_mean_difference(actual, expected)'));
  assert.ok(script.includes('mean pixel difference'));
  assert.ok(script.includes('expected_legacy = make_legacy_tile(mascot).resize((192, 192), Image.Resampling.LANCZOS)'));
  assert.ok(script.includes('ic_launcher_round.png'));
  assert.ok(script.includes('def verify_apk(apk_path):'));
  assert.ok(script.includes('def remove_unused_launcher_resources(res_dir):'));
  assert.ok(script.includes('azure_launcher_foreground.png'));
  assert.ok(script.includes('@mipmap/azure_launcher_foreground'));
  assert.ok(script.includes('android:icon="@mipmap/azure_launcher"'));
  assert.ok(script.includes('android:roundIcon="@mipmap/azure_launcher_round"'));
  assert.ok(script.includes('drawable-anydpi-v24'));
  assert.ok(script.includes('def decode_binary_xml(data):'));
  assert.ok(script.includes('def decode_resource_file_paths(data):'));
  assert.ok(script.includes('def verify_manifest_icon_resources(apk):'));
  assert.ok(script.includes('def verify_adaptive_layer_references(apk, resource_table):'));
  assert.ok(script.includes('Unused Capacitor launcher template resources remain in APK'));
  assert.ok(script.includes('foreground_occupancy < 0.60'));
  assert.ok(workflow.includes('npx --yes @capacitor/assets generate --android'));
  assert.ok(workflow.includes('VERSION_CODE="$(npm pkg get androidVersionCode'));
  assert.ok(workflow.includes('VERSION_NAME="$(npm pkg get version'));
  assert.ok(workflow.includes('versionCode $VERSION_CODE'));
  assert.ok(workflow.includes('versionName \\"$VERSION_NAME\\"'));
  assert.ok(workflow.includes('python3 scripts/generate-android-icon.py --verify-apk'));
  assert.ok(pkg.androidVersionCode > 0);
});

test('dark system controls remain enabled', () => {
  const css = read('src/styles.css');
  assert.ok(css.includes('color-scheme:dark'));
});


test('Azure illustrations stay standalone and detached edge fragments are cleaned before bundling', () => {
  const icons = read('src/components/AzureIcon.tsx');
  const cleaner = read('scripts/clean-azure-icons.py');
  const workflow = read('.github/workflows/android-apk.yml');
  assert.ok(icons.includes("waitingIcon from '../assets/azure-waiting.png'"));
  assert.ok(icons.includes('waiting:waitingIcon'));
  assert.ok(icons.includes('objectFit:\'contain\''));
  assert.ok(!icons.includes('backgroundImage'));
  assert.ok(!icons.includes('azure-library.webp'));
  assert.ok(!icons.includes('azure-system.webp'));
  assert.ok(cleaner.includes('"azure-waiting.png": ('));
  assert.ok(cleaner.includes('(68, 9, 100, 17)'));
  assert.ok(cleaner.includes('(124, 9, 162, 17)'));
  assert.ok(cleaner.includes('pixels[x, y] = (0, 0, 0, 0)'));
  assert.ok(!cleaner.includes('.crop('));
  const cleanupStep = workflow.indexOf('python3 scripts/clean-azure-icons.py');
  const buildStep = workflow.indexOf('run: npm run build');
  assert.ok(cleanupStep >= 0 && cleanupStep < buildStep);
});


test('dashboard life and collection gauges use the Finance v2 balance hierarchy', () => {
  const dashboard = read('src/features/dashboard/Dashboard.tsx');
  const css = read('src/styles.css');
  assert.ok(dashboard.includes('title="Жизнь" remaining={financeV2.actual.life.balance} limit={financeV2.actual.life.budget}'));
  assert.ok(dashboard.includes('budgetMonth:todayDate().slice(0,7)'));
  assert.ok(dashboard.includes('title="Коллекция" remaining={financeV2.actual.collection.balance} limit={budgetLimits.collection}'));
  assert.ok(dashboard.includes('<div className="budget-small-grid">'));
  assert.ok(dashboard.includes('<BudgetGauge tone="pink" title="Коллекция"'));
  assert.ok(css.includes('.budget-gauge-pink .gauge-progress{stroke:#d63384'));
  assert.ok(css.includes('.budget-section .budget-gauge-pink .gauge-progress{stroke:#d63384'));
  assert.ok(css.includes('.budget-section .budget-gauge-pink .gauge-percent{fill:#76234f'));
  assert.ok(css.includes('.budget-small-grid .gauge-svg{max-width:148px'));
  assert.ok(!dashboard.includes('Общий остаток'));
  assert.ok(!dashboard.includes('Защищённая цель подушки'));
  assert.ok(css.includes('.budget-small-grid.single{grid-template-columns:1fr}'));
  assert.ok(css.includes('.budget-section .gauge-progress{stroke:#75b9e9'));
});


test('Finance V2 exposes separate Life and Collection budget editors and keeps reserve target separate',()=>{
  const finance=read('src/features/finance/FinanceV2Page.tsx');
  const app=read('src/App.tsx');
  const dashboard=read('src/features/dashboard/Dashboard.tsx');
  const css=read('src/styles.css');
  assert.ok(finance.includes('Настроить бюджет</button>'));
  assert.ok(finance.includes('onClick={openBudgetSettings}'));
  assert.ok(finance.includes('Настроить</button>'));
  assert.ok(finance.includes('finance-v2-life-meter'));
  assert.ok(finance.includes('finance-v2-hero collection'));
  assert.ok(finance.includes('Целевой бюджет Коллекции'));
  assert.ok(finance.includes('Оклад / зарплата, ₽'));
  assert.ok(finance.includes('Цель подушки настраивается отдельно'));
  assert.ok(finance.includes("scope==='life'?'Бюджет «Жизни»':'Целевой бюджет «Коллекции»'"));
  assert.ok(!finance.includes('Бюджеты контуров'));
  assert.ok(!finance.includes('finance-v2-target-budget'));
  assert.ok(!finance.includes('collectionTargetDraft'));
  assert.ok(app.includes("initialOpenBudgetSettings={page==='finance'}"));
  assert.ok(app.includes('financialCushion,headerConfig'));
  assert.ok(dashboard.includes("onNavigate('finance')"));
  assert.ok(dashboard.includes('onNavigate("life")'));
  assert.ok(css.includes('.app-shell:not(.finance-shell){padding-top:calc(16px + max(env(safe-area-inset-top,0px),24px))}'));
});


test('preorder and scheduled-payment calendar cards share a strict two-column photo/details/actions layout',()=>{
  const finance=read('src/features/finance/FinanceV2Page.tsx');
  const css=read('src/styles.css');
  assert.ok(finance.includes('className="collection-calendar-entry calendar-order-card"'));
  assert.ok(finance.includes('className="collection-calendar-entry preorder calendar-order-card"'));
  assert.equal((finance.match(/className="calendar-order-photo"/g)||[]).length,2);
  assert.equal((finance.match(/className="calendar-order-content"/g)||[]).length,2);
  assert.equal((finance.match(/calendar-order-actions/g)||[]).length,2);
  assert.ok(css.includes('.calendar-order-card{display:grid!important;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)!important'));
  assert.ok(css.includes('.calendar-order-photo>img{display:block;width:100%;height:100%;min-height:190px;object-fit:cover'));
  assert.ok(css.includes('.calendar-order-content{grid-column:2;grid-row:1;display:flex!important;flex-direction:column'));
  assert.ok(css.includes('@media(max-width:420px)'));
  assert.ok(css.includes('@media(max-width:340px)'));
});
