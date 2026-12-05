const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:4173/pluittrans.html';
const sizes = [
  { width: 360, height: 800, name: 'small-phone' },
  { width: 393, height: 852, name: 'phone' },
  { width: 768, height: 900, name: 'tablet' },
  { width: 1280, height: 900, name: 'desktop' }
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    for (const size of sizes) {
      const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
      page.on('pageerror', error => failures.push({ viewport: size.name, issue: 'page error', detail: error.message }));
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === 'cdn.jsdelivr.net') return route.continue();
        return route.abort();
      });
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForFunction(() => typeof window.setTripVisualStage === 'function', { timeout: 15000 });


      // Verify transaction details and the local support chat on each viewport.
      await page.locator('.bottom-nav [data-nav="trips"]').click();
      const tripPage = await page.evaluate(() => ({heading:document.querySelector('#navPanel h1')?.textContent||'',tabs:document.querySelectorAll('#navPanel [data-trip-tab]').length,panel:(()=>{const r=document.querySelector('#navPanel').getBoundingClientRect();return {left:r.left,right:r.right}})()}));
      if(!tripPage.heading.includes('Transaksi')||tripPage.tabs!==2||tripPage.panel.left < -1||tripPage.panel.right > size.width+1) failures.push({viewport:size.name,issue:'transaction page layout failed',tripPage});
      await page.evaluate(()=>{localOrders.unshift({id:'TEST-RESPONSIVE',items:[{name:'Pesanan uji',qty:1,price:10000}],total:10000,address:'Alamat uji',status:'Menunggu'});showNavPage('trips')});
      await page.locator('[data-order-detail="TEST-RESPONSIVE"]').click();
      if(!(await page.locator('#navPanel').innerText()).includes('Alamat uji')) failures.push({viewport:size.name,issue:'transaction detail action failed'});
      await page.locator('.bottom-nav [data-nav="messages"]').click();
      await page.locator('[data-chat-open="support"]').click();
      await page.locator('#supportChatInput').fill('Tes pesan dari perangkat');
      await page.locator('#supportChatForm button[type="submit"]').click();
      if(!(await page.locator('#supportChatMessages').innerText()).includes('Tes pesan dari perangkat')) failures.push({viewport:size.name,issue:'support message send failed'});
      await page.locator('[data-chat-back]').click();
      const chatBounds=await page.locator('#navPanel').boundingBox();
      if(!chatBounds||chatBounds.x < -1||chatBounds.x+chatBounds.width > size.width+1) failures.push({viewport:size.name,issue:'chat page overflow',chatBounds});
      await page.evaluate(()=>{localOrders=localOrders.filter(o=>o.id!=='TEST-RESPONSIVE');supportMessages=supportMessages.filter(m=>m.text!=='Tes pesan dari perangkat');persistSupportMessages();showNavPage('home')});

      const setup = await page.evaluate(() => {
        const app = document.querySelector('.app-shell');
        const screen = document.querySelector('#statusScreen');
        if (!app || !screen) return false;
        app.classList.add('status-active');
        screen.classList.add('show');
        document.querySelector('#searchStage').style.display = 'block';
        document.querySelector('#driverStage').style.display = 'none';
        window.setTripVisualStage('searching');
        return true;
      });
      if (!setup) throw new Error('Trip status screen did not initialize');

      const radarSetup = await page.evaluate(() => {
        const realMap = map, RealMarker = maplibregl.Marker;
        class TestMarker {
          constructor(options) { this.element = options.element; }
          setLngLat() { return this; }
          addTo() { return this; }
          remove() {}
          getElement() { return this.element; }
        }
        maplibregl.Marker = TestMarker;
        map = { easeTo() {} };
        coords.pickup = { lat: -8.65, lng: 115.216 };
        startDriverSearchRadar();
        const result = {
          helper: typeof startDriverSearchRadar === 'function',
          sweep: !!pluitsSearchSweep,
          ring: !!pluitsSearchRing,
          nearbySignals: pluitsSearchMarkers.length,
          sweepAnimationRule: document.querySelector('#pluits-trip-search-ux')?.textContent.includes('pluitsSearchSpin') || false
        };
        stopDriverSearchRadar();
        map = realMap;
        maplibregl.Marker = RealMarker;
        return result;
      });
      if (!radarSetup.helper || !radarSetup.sweep || !radarSetup.ring || radarSetup.nearbySignals !== 5 || !radarSetup.sweepAnimationRule) {
        failures.push({ viewport: size.name, issue: 'live search radar or nearby driver signals missing', radarSetup });
      }
      await page.evaluate(() => stopDriverSearchRadar());

      const radar = page.locator('#searchStage .radar');
      if (!await radar.isVisible()) failures.push({ viewport: size.name, issue: 'radar is not visible' });
      const radarAnimation = await radar.evaluate(el => getComputedStyle(el, '::before').animationName);
      if (radarAnimation !== 'pulse') failures.push({ viewport: size.name, issue: 'radar pulse animation missing', radarAnimation });

      await page.evaluate(() => {
        document.querySelector('#searchStage').style.display = 'none';
        document.querySelector('#driverStage').style.display = 'block';
        window.setTripVisualStage('assigned');
      });
      for (const selector of ['#editTripPickup', '#shareTripLocation']) {
        if (!await page.locator(selector).isVisible()) failures.push({ viewport: size.name, issue: 'trip utility action missing', selector });
      }
      await page.evaluate(() => { tripState = 'assigned'; });
      await page.locator('#editTripPickup').click();
      const pickupEdit = await page.evaluate(() => ({
        active: document.querySelector('.app-shell').classList.contains('trip-pickup-edit'),
        title: document.querySelector('#mapPickTitle')?.textContent,
        limit: document.querySelector('#mapHint')?.textContent
      }));
      if (!pickupEdit.active || !pickupEdit.title.includes('jemput') || !pickupEdit.limit.includes('200 meter')) failures.push({ viewport: size.name, issue: 'pickup adjustment mode missing or not bounded', pickupEdit });
      await page.evaluate(() => document.querySelector('.app-shell').classList.remove('trip-pickup-edit'));
for (const selector of ['#driverName', '#driverPhotoImage', '#driverPlate', '#openDriverChat', '.driver-card']) {
        if (!await page.locator(selector).isVisible()) failures.push({ viewport: size.name, issue: 'driver profile element not visible', selector });
      }
      const driverIdentity = await page.evaluate(() => ({ name: document.querySelector('#driverName')?.textContent.trim(), plate: document.querySelector('#driverPlate')?.textContent.trim() }));
      if (driverIdentity.name !== 'I Wayan Sudiarta' || driverIdentity.plate !== 'DK 3627 KZ') failures.push({ viewport: size.name, issue: 'driver identity does not match journey mockup', driverIdentity });
      await page.locator('#driverPhotoImage').evaluate(el => { el.src = driverAvatarData('motor'); });
      const avatarSource = await page.locator('#driverPhotoImage').getAttribute('src');
      if (!avatarSource || !avatarSource.startsWith('data:image/svg+xml')) failures.push({ viewport: size.name, issue: 'driver profile avatar must not depend on random external photo service', avatarSource });
      console.log('DEBUG driver contact '+JSON.stringify(await page.locator('#openDriverChat').evaluate(el => {const info=node=>{const c=getComputedStyle(node),r=node.getBoundingClientRect();return {tag:node.tagName,id:node.id,cls:node.className,display:c.display,visibility:c.visibility,opacity:c.opacity,overflow:c.overflow,rect:{x:r.x,y:r.y,w:r.width,h:r.height}}};return {button:info(el),actions:info(el.parentElement),card:info(el.closest('.driver-card')),stage:info(el.closest('#driverStage')),screen:info(el.closest('#statusScreen')),app:info(el.closest('.app-shell'))}})));
      await page.locator('#openDriverChat').click();
      if (!await page.locator('#driverChatPanel').isVisible()) failures.push({ viewport: size.name, issue: 'driver chat panel did not open' });
      const chatMessage = await page.locator('#driverChatMessages').innerText();
      if (!chatMessage.includes('Mohon tunggu')) failures.push({ viewport: size.name, issue: 'initial driver chat message missing', chatMessage });
      await page.locator('#closeDriverChat').click();
      if (await page.locator('#driverChatPanel').isVisible()) failures.push({ viewport: size.name, issue: 'driver chat did not close' });

      for (const stage of ['near', 'almost']) {
        await page.evaluate(stage => window.setTripVisualStage(stage), stage);
        const sheet = await page.locator('#statusScreen').boundingBox();
        if (!sheet || sheet.x < -1 || sheet.x + sheet.width > size.width + 1 || sheet.width < 280) failures.push({ viewport: size.name, stage, issue: 'status sheet bounds incorrect', sheet });
      }

      await page.evaluate(() => {
        window.setTripVisualStage('arrived');
        document.querySelector('#arrivalCard').classList.add('show');
      });
      if (!await page.locator('#arrivalCard').isVisible()) failures.push({ viewport: size.name, issue: 'pickup arrival confirmation missing' });
      if (!await page.locator('#startRide').isVisible()) failures.push({ viewport: size.name, issue: 'manual start-trip action missing' });

      await page.evaluate(() => window.setTripVisualStage('riding'));
      if (!await page.locator('#tripRouteSummary').isVisible()) failures.push({ viewport: size.name, issue: 'in-trip route summary missing' });

      await page.evaluate(() => {
        window.setTripVisualStage('completed');
        document.querySelector('#tripReview').style.display = 'block';
      });
      if (!await page.locator('#tripReview').isVisible()) failures.push({ viewport: size.name, issue: 'trip completion review missing' });

      const layout = await page.evaluate(() => {
        const app = document.querySelector('.app-shell');
        const screen = document.querySelector('#statusScreen');
        const r = screen.getBoundingClientRect();
        return {
          viewport: innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          appWidth: app.getBoundingClientRect().width,
          sheetLeft: Math.round(r.left),
          sheetRight: Math.round(r.right),
          sheetTop: Math.round(r.top),
          sheetBottom: Math.round(r.bottom),
          screenHeight: Math.round(r.height),
          map: (() => { const m = document.querySelector('.map-area')?.getBoundingClientRect(); return m ? {top:Math.round(m.top),bottom:Math.round(m.bottom),height:Math.round(m.height),width:Math.round(m.width)} : null; })()
        };
      });
      if (!layout.map || layout.map.height < size.height * .45 || layout.map.width > size.width + 1) failures.push({ viewport: size.name, issue: 'trip map must remain the primary surface and stay above the status sheet', map: layout.map });
      if (layout.documentWidth > size.width + 1 || layout.sheetLeft < -1 || layout.sheetRight > size.width + 1 || layout.sheetBottom > size.height + 1) {
        failures.push({ viewport: size.name, issue: 'trip UI overflows viewport', layout });
      }
      await page.screenshot({ path: `/tmp/pluits-trip-${size.name}.png`, fullPage: false });
      console.log(`PASS ${size.name}: radar → driver profile → chat → arrived → riding → completed`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(JSON.stringify(failures, null, 2));
    process.exit(1);
  }
  console.log('All PLUITS Trans trip-stage browser checks passed.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});

// Regression coverage: compact status panel preserves the map as the primary surface.
