// Capture genuine live interactive footage of LifeOS using hypit capture run
export const options = {
  launch: {
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async ({ page, screenshot, record, args, log }) => {
  const [baseUrl, clipOverviewPath, clipViewsPath, heroShotPath] = args;

  // Seed guest session + rich sample monthly check-ins & focus sessions so the live dashboard tells a real story
  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('lifeos_auth_is_guest', 'true');
      localStorage.setItem('lifeos_theme', JSON.stringify('light'));

      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
      const todayDay = now.getDate();

      // Seed check-ins for past days of the month (leaving today open for the live click!)
      const checkins = {};
      const moods = ['great', 'great', 'okay', 'great', 'great', 'okay'];
      for (let d = 1; d < todayDay; d++) {
        if (d % 6 !== 0) {
          checkins[`${ym}-${pad(d)}`] = moods[d % moods.length];
        }
      }
      localStorage.setItem('lifeos_daily_checkin_v1', JSON.stringify(checkins));

      // Seed 7 days of focus sessions for the Focus Momentum chart
      const sessions = [];
      const durations = [45, 75, 60, 90, 50, 110, 65];
      for (let i = 6; i >= 0; i--) {
        const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const dateStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
        sessions.push({
          id: `seed-sess-${i}`,
          date: dateStr,
          duration: durations[6 - i],
          category: 'Programming',
          mode: 'focus',
          completed: true,
          notes: 'Deep focus block',
        });
      }
      localStorage.setItem('lifeos_pomodoro_sessions', JSON.stringify(sessions));
    } catch {}
  });

  log(`Opening ${baseUrl}`);
  await page.goto(baseUrl, { waitUntil: 'networkidle2' });
  await sleep(1200);

  // If AuthPage is shown for any reason, click Continue as Guest
  await page.evaluate(() => {
    const guestBtn = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Continue as Guest')
    );
    if (guestBtn) guestBtn.click();
  });
  await sleep(1000);

  // Wait for hero title to settle
  await page.waitForSelector('h1', { visible: true });
  await sleep(600);

  // Save crisp still frame of clean Overview state
  await screenshot({ path: heroShotPath });
  log(`Saved hero screenshot -> ${heroShotPath}`);

  // ── RECORDING 1: Overview, Live Daily Check-In (+1 day + Toast), Plan & Focus tab ──
  log('Recording clip 1: Overview & Daily Check-In...');
  const rec1 = await record({ path: clipOverviewPath, fps: 30 });
  await sleep(1800);

  // Click "Great" mood tile in Daily Check-In
  const clickedGreat = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find((b) => b.textContent?.trim() === 'Great');
    if (target) {
      target.click();
      return true;
    }
    return false;
  });
  log(`Clicked Great check-in: ${clickedGreat}`);
  await sleep(2500);

  // Click "Plan & Focus" sliding pill tab
  const clickedPlan = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find((b) => b.textContent?.includes('Plan & Focus'));
    if (target) {
      target.click();
      return true;
    }
    return false;
  });
  log(`Switched to Plan & Focus tab: ${clickedPlan}`);
  await sleep(3200);

  await rec1.stop();
  log(`Finished recording clip 1 -> ${clipOverviewPath}`);

  // ── RECORDING 2: Tasks Kanban + Origin-Aware Dark Theme Reveal ──
  log('Recording clip 2: Tasks Kanban & Dark Reveal...');
  const rec2 = await record({ path: clipViewsPath, fps: 30 });

  // Navigate to Tasks via sidebar link
  await page.evaluate(() => {
    const link = [...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/tasks');
    if (link) link.click();
  });
  await sleep(1400);

  // Switch List -> Kanban sliding pill tab
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find((b) => b.textContent?.trim() === 'Kanban');
    if (target) target.click();
  });
  await sleep(2200);

  // Navigate back to Dashboard Overview
  await page.evaluate(() => {
    const link = [...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/');
    if (link) link.click();
  });
  await sleep(1400);

  // Trigger Origin-Aware Circular Dark Theme Reveal
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label*="Switch to"]');
    if (btn) btn.click();
  });
  await sleep(2800);

  await rec2.stop();
  log(`Finished recording clip 2 -> ${clipViewsPath}`);
};
