/**
 * 恐龍復健島 DINO WORLD - Frontend Controller
 */
(() => {
  const $ = (id) => document.getElementById(id);

  const VOICE_TRIGGER_LABELS = [
    ["first_meet", "初次相遇"],
    ["daily_greeting", "每日登入"],
    ["click_interact", "點擊互動"],
    ["feed_react", "餵食反應"],
    ["toy_react", "玩玩具"],
    ["rehab_complete", "完成復健"],
    ["level_up", "升級對話"],
    ["sleep_react", "睡覺反應"],
    ["wake_up", "被叫醒"],
    ["special_event", "特殊事件"],
    ["tired_react", "疲倦反應"],
    ["mystery_complete", "神秘任務完成"],
  ];

  const RARITY_LABELS = {
    common: "普通",
    rare: "稀有",
    epic: "史詩",
    legendary: "傳說",
    mythic: "神秘限定",
  };

  function detectTimeModeByClock() {
    const h = new Date().getHours();
    if (h >= 6 && h < 17) return "day";
    if (h >= 17 && h < 20) return "sunset";
    return "night";
  }

  const state = {
    user: null,
    loginRole: "patient",
    dashboard: null,
    therapistData: null,
    islandRenderer: null,
    restaurantRenderer: null,
    playroomRenderer: null,
    bedroomRenderer: null,
    shopRenderer: null,
    healthRenderer: null,
    activePatientTab: "rehab",
    shopDept: "food",
    shopConfirmCtx: null,
    decorDinoId: null,
    decorDraft: null,
    persTestId: "tsundere",
    persTestPartnerId: null,
    timeMode: detectTimeModeByClock(),
    showAllOwned: true,
    sleepingByUser: {},
    wokenByTime: {},
    reminderLoopId: null,
    reminderNotifiedKey: null,
    lastToyId: "toy_ball",
    lastToyReplies: {},
    bubbleRehabMode: "free",
    placingIslandItem: null,
    eggsRenderer: null,
    detailViewMode: "front",
    portraitFrame: 0,
    portraitMood: "idle",
    portraitMoodTimer: 0,
    activeTask: null,
    exCompletedSets: 0,
    exSecondsLeft: 0,
    exTimerId: null,
    exRunning: false,
    reminderDismissed: false,
    detailDinoId: null,
  };

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), 3600);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function api(url, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (state.user) headers["X-User-Id"] = String(state.user.id);
    if (options.body && !(options.body instanceof Blob) && !(options.body instanceof File) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(url, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `請求失敗 (${res.status})`);
    return data;
  }

  // ---- Audio Controls ----
  function syncAudioUI() {
    $("muteToggleBtn").textContent = window.dinoVoice.muted ? "🔇 靜音中" : "🔊 語音開";
    $("volumeSlider").value = String(Math.round(window.dinoVoice.volume * 100));
  }

  $("muteToggleBtn").addEventListener("click", () => {
    window.dinoVoice.setMuted(!window.dinoVoice.muted);
    syncAudioUI();
    if (!window.dinoVoice.muted) {
      window.dinoVoice.playClick();
      showToast("已開啟恐龍自然中文配音");
    }
  });

  $("volumeSlider").addEventListener("input", () => {
    window.dinoVoice.setVolume(Number($("volumeSlider").value) / 100);
    if (window.dinoVoice.muted && Number($("volumeSlider").value) > 0) {
      window.dinoVoice.setMuted(false);
      syncAudioUI();
    }
  });

  // ---- Partner Portrait Helpers ----
  function refreshSidePartnerArt(mood = null) {
    if (!state.dashboard?.partner) return;
    const p = state.dashboard.partner;
    const el = $("sidePartnerArt");
    if (el) {
      el.innerHTML = window.PokemonDinoArt.renderDinoSVG(p, {
        size: 175,
        mood,
        dinoLevel: p.dino_level || 1,
      });
    }
  }

  function handleDinoLevelResult(p, lvlRes) {
    if (!lvlRes || !lvlRes.dino_leveled_up) return;
    setTimeout(() => {
      window.dinoVoice.playHatchFanfare();
      window.dinoVoice.playDinoVoice(p, p.personality, "level_up");
      showToast(`🎉 ${p.name} 升到 Lv.${lvlRes.new_dino_level}（${lvlRes.dino_stage}）！`);
    }, 600);
  }

  // ---- Login, Therapist Registration & Account Switcher ----
  function setLoginMode(mode) {
    const isReg = mode === "register";
    if (!isReg) state.loginRole = mode;
    $("loginTabPatient").classList.toggle("active", mode === "patient");
    $("loginTabTherapist").classList.toggle("active", mode === "therapist");
    $("loginTabRegister").classList.toggle("active", isReg);
    $("loginForm").classList.toggle("hidden", isReg);
    $("therapistRegisterForm").classList.toggle("hidden", !isReg);
    $("patientAuthNote").classList.toggle("hidden", mode !== "patient");
    if (!isReg) {
      $("loginIdentifierLabel").textContent = mode === "patient" ? "病人代碼" : "治療師帳號";
      $("loginIdentifier").placeholder = mode === "patient" ? "例如 P001" : "例如 therapist";
    }
    $("loginError").textContent = "";
    $("regError").textContent = "";
  }

  $("loginTabPatient").addEventListener("click", () => setLoginMode("patient"));
  $("loginTabTherapist").addEventListener("click", () => setLoginMode("therapist"));
  $("loginTabRegister").addEventListener("click", () => setLoginMode("register"));

  async function loadDemoAccounts() {
    try {
      const data = await api("/api/demo-accounts");
      const wrap = $("demoAccountList");
      wrap.innerHTML = "";
      data.accounts.forEach((acc) => {
        const isT = acc.role === "therapist";
        const card = document.createElement("div");
        card.className = "card-subtle between";
        card.innerHTML = `
          <div>
            <strong>${isT ? "🩺 " : "🦕 "}${escapeHtml(acc.display_name)}</strong>
            <div style="font-size:0.86rem; color:var(--muted);">
              ${isT ? `帳號：${escapeHtml(acc.username)}` : `病人代碼：${escapeHtml(acc.patient_code)}`} ／ 密碼：${escapeHtml(acc.password)}
            </div>
          </div>
          <button type="button" class="btn btn-sm ${isT ? "btn-info" : "btn-primary"}">一鍵登入</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          window.dinoVoice.playClick();
          performLogin(isT ? acc.username : acc.patient_code, acc.password, acc.role);
        });
        wrap.appendChild(card);
      });
    } catch (err) {
      $("demoAccountList").innerHTML = `<div style="color:var(--danger);">${escapeHtml(err.message)}</div>`;
    }
  }

  async function performLogin(identifier, password, role) {
    $("loginError").textContent = "";
    try {
      const res = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password, role }),
      });
      state.user = res.user;
      localStorage.setItem("dw4_user", JSON.stringify(res.user));
      await enterApp();
    } catch (err) {
      $("loginError").textContent = err.message;
    }
  }

  $("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    window.dinoVoice.playClick();
    performLogin($("loginIdentifier").value.trim(), $("loginPassword").value.trim(), state.loginRole);
  });

  $("therapistRegisterForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    window.dinoVoice.playClick();
    $("regError").textContent = "";
    const username = $("regUsername").value.trim();
    const display_name = $("regDisplayName").value.trim();
    const password = $("regPassword").value;
    const confirm = $("regPasswordConfirm").value;
    if (password !== confirm) {
      $("regError").textContent = "兩次輸入的密碼不一致";
      return;
    }
    try {
      const res = await api("/api/therapist/register", {
        method: "POST",
        body: JSON.stringify({ username, display_name, password }),
      });
      state.user = res.user;
      localStorage.setItem("dw4_user", JSON.stringify(res.user));
      $("therapistRegisterForm").reset();
      window.dinoVoice.playCheck();
      showToast(`歡迎加入，${res.user.display_name}！點擊「+ 新增病人」即可建立病人帳號。`);
      await enterApp();
    } catch (err) {
      $("regError").textContent = err.message;
    }
  });

  $("switchAccountBtn").addEventListener("click", () => {
    window.dinoVoice.playClick();
    window.dinoVoice.stopSpeaking();
    stopExerciseTimer();
    state.user = null;
    state.dashboard = null;
    localStorage.removeItem("dw4_user");
    $("newPatientCredBox").classList.add("hidden");
    $("patientView").classList.add("hidden");
    $("therapistView").classList.add("hidden");
    $("userBadge").classList.add("hidden");
    $("switchAccountBtn").classList.add("hidden");
    $("loginView").classList.remove("hidden");
    loadDemoAccounts();
  });

  async function enterApp() {
    $("loginView").classList.add("hidden");
    $("userBadge").classList.remove("hidden");
    $("switchAccountBtn").classList.remove("hidden");

    if (state.user.role === "patient") {
      $("userBadge").textContent = `🦕 ${state.user.display_name} (${state.user.patient_code})`;
      $("therapistView").classList.add("hidden");
      $("patientView").classList.remove("hidden");
      switchPatientTab("rehab");
      await loadPatientDashboard();
    } else {
      $("userBadge").textContent = `🩺 ${state.user.display_name}`;
      $("patientView").classList.add("hidden");
      $("therapistView").classList.remove("hidden");
      switchTherapistTab("patients");
      await loadTherapistOverview();
    }
  }

  const ALL_PATIENT_TABS = [
    "rehab", "island", "partner", "dex", "mystery", "eggs",
    "bedroom", "playroom", "restaurant", "shop", "decor", "health", "backpack", "achievements",
  ];

  // ---- Patient 14-Page Navigation ----
  function switchPatientTab(tabName) {
    if (!ALL_PATIENT_TABS.includes(tabName)) tabName = "rehab";
    state.activePatientTab = tabName;
    document.querySelectorAll("[data-ptab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.ptab === tabName);
    });
    ALL_PATIENT_TABS.forEach((t) => {
      $(`ptab-${t}`)?.classList.toggle("hidden", t !== tabName);
    });

    if (tabName !== "island") state.islandRenderer?.stop();
    if (tabName !== "restaurant") state.restaurantRenderer?.stop();
    if (tabName !== "playroom") state.playroomRenderer?.stop();
    if (tabName !== "bedroom") state.bedroomRenderer?.stop();
    if (tabName !== "shop") state.shopRenderer?.stop();
    if (tabName !== "health") state.healthRenderer?.stop();
    if (tabName !== "eggs") state.eggsRenderer?.stop();

    if (tabName === "island") {
      ensureIslandRenderer();
      state.islandRenderer?.start();
    } else if (tabName === "restaurant") {
      ensureRestaurantRenderer();
      renderRestaurantModal();
      state.restaurantRenderer?.start();
    } else if (tabName === "playroom") {
      ensurePlayroomRenderer();
      renderPlayroomModal();
      state.playroomRenderer?.start();
    } else if (tabName === "bedroom") {
      ensureBedroomRenderer();
      renderBedroomModal();
      state.bedroomRenderer?.start();
    } else if (tabName === "shop") {
      ensureShopRenderer();
      renderShopTab(state.dashboard);
      state.shopRenderer?.start();
    } else if (tabName === "health") {
      ensureHealthRenderer();
      renderHealthTab(state.dashboard);
      state.healthRenderer?.start();
    } else if (tabName === "eggs") {
      ensureEggsRenderer();
      renderEggsTab(state.dashboard);
      state.eggsRenderer?.start();
    } else if (tabName === "decor") {
      renderDecorTab(state.dashboard);
    } else if (tabName === "backpack") {
      renderBackpackTab(state.dashboard);
    } else if (tabName === "partner") {
      renderPartnerTab(state.dashboard);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function applyTimeModeUI(mode) {
    state.timeMode = mode;
    document.querySelectorAll(".island-time-btn").forEach((b) => {
      b.classList.toggle("btn-info", b.dataset.time === mode);
    });
    if (state.islandRenderer) state.islandRenderer.setTimeMode(mode);
  }

  document.querySelectorAll(".island-time-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.dinoVoice.playClick();
      state.wokenByTime = {};
      state.sleepingByUser = {};
      applyTimeModeUI(btn.dataset.time);
      syncIslandState(state.dashboard);
      if (state.activePatientTab === "bedroom") renderBedroomModal();
      const modeNames = { day: "晴空白天", sunset: "夕陽黃昏", night: "星夜夜晚" };
      showToast(`已切換為「${modeNames[btn.dataset.time] || btn.dataset.time}」，恐龍作息與房間光線已同步！`);
    });
  });

  document.querySelectorAll("[data-ptab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.dinoVoice.playClick();
      switchPatientTab(btn.dataset.ptab);
    });
  });
  document.addEventListener("click", (e) => {
    const jBtn = e.target.closest("[data-jump-ptab]");
    if (jBtn) {
      window.dinoVoice.playClick();
      switchPatientTab(jBtn.dataset.jumpPtab);
    }
    const fsBtn = e.target.closest(".room-fs-btn");
    if (fsBtn) {
      const card = $(fsBtn.dataset.fsTarget);
      if (card) {
        const active = card.classList.toggle("is-fullscreen");
        fsBtn.textContent = active ? "✕ 退出全螢幕" : "⛶ 全螢幕";
      }
    }
  });

  $("sideGoIslandBtn").addEventListener("click", () => {
    window.dinoVoice.playClick();
    switchPatientTab("island");
  });

  function handleIslandDinoInteract(hitDino) {
    if (!state.dashboard?.partner) return;
    const p = state.dashboard.partner;
    if (hitDino) {
      window.dinoVoice.playPetSound();
      $("partnerBubble").textContent = "💖 ...";
      state.islandRenderer?.triggerReaction("✨ 好開心！", 170);
      setTimeout(() => {
        const line = window.dinoVoice.playDinoVoice(p, p.personality, "click_interact");
        $("partnerBubble").textContent = line;
        state.islandRenderer?.triggerReaction(line, 170);
      }, 380);
    } else {
      window.dinoVoice.playClick();
    }
  }

  function handleIslandBuildingEnter(buildingId) {
    if (!state.dashboard?.partner) return;
    window.dinoVoice.playClick();
    if (buildingId === "restaurant") switchPatientTab("restaurant");
    else if (buildingId === "playroom") switchPatientTab("playroom");
    else if (buildingId === "bedroom") switchPatientTab("bedroom");
    else if (buildingId === "shop") switchPatientTab("shop");
    else if (buildingId === "health") switchPatientTab("health");
    else if (buildingId === "eggs") switchPatientTab("eggs");
    else if (buildingId === "center") {
      const p = state.dashboard.partner;
      window.dinoVoice.playHealChime();
      state.islandRenderer?.walkToBuilding("center");
      const cheer = `${p.name}充飽元氣了，今天一起完成運動吧！`;
      $("partnerBubble").textContent = cheer;
      state.islandRenderer?.triggerReaction("✨ 元氣恢復！", 170);
      setTimeout(() => window.dinoVoice.playDinoVoice(p, p.personality, "rehab_complete", cheer), 520);
      showToast("🏥 元氣補給完成：活力滿滿！");
    }
  }

  function ensureIslandRenderer() {
    if (!state.islandRenderer) {
      state.islandRenderer = new window.PokemonDinoArt.PokemonIslandRenderer(
        $("islandCanvas"),
        (hitDino) => handleIslandDinoInteract(hitDino),
        (buildingId) => handleIslandBuildingEnter(buildingId)
      );
      state.islandRenderer.onPlacePick = (itemId, x, y) => saveIslandPropLayout(itemId, { x, y });
      state.islandRenderer.setTimeMode(state.timeMode);
      applyTimeModeUI(state.timeMode);
    }
    state.islandRenderer.start();
  }

  function ensureRestaurantRenderer() {
    if (!state.restaurantRenderer && $("restaurantCanvas")) {
      state.restaurantRenderer = new window.PokemonDinoArt.RestaurantSceneRenderer($("restaurantCanvas"));
    }
    if (state.restaurantRenderer && state.dashboard?.partner) {
      state.restaurantRenderer.setDino(state.dashboard.partner);
    }
  }

  function ensurePlayroomRenderer() {
    if (!state.playroomRenderer && $("playroomCanvas")) {
      state.playroomRenderer = new window.PokemonDinoArt.PlayroomSceneRenderer(
        $("playroomCanvas"),
        (landX, landY) => {
          if (!state.dashboard?.player) return;
          const unlocked = state.dashboard.player.unlocked_toys || ["toy_ball"];
          const chosen = unlocked.includes(state.lastToyId) ? state.lastToyId : unlocked[0] || "toy_ball";
          playWithToy(chosen, landX, landY);
        }
      );
    }
    if (state.playroomRenderer && state.dashboard?.partner) {
      state.playroomRenderer.setDino(state.dashboard.partner);
      state.playroomRenderer.setRehabMode(state.dashboard.care_summary?.bubble_rehab_mode || state.bubbleRehabMode || "free");
      state.playroomRenderer.onBubbleFinish = (goldenPops, totalPops) => {
        if ($("playroomBubble") && totalPops > 0) {
          $("playroomBubble").textContent = `🫧 本輪追逐戳破了 ${totalPops} 顆泡泡（含金色泡泡 ${goldenPops} 顆）！恐龍開心極了！`;
        }
      };
    }
  }

  function ensureEggsRenderer() {
    if (!state.eggsRenderer && $("eggsCanvas")) {
      state.eggsRenderer = new window.PokemonDinoArt.EggHatcherySceneRenderer($("eggsCanvas"));
    }
  }

  function ensureBedroomRenderer() {
    if (!state.bedroomRenderer && $("bedroomCanvas")) {
      state.bedroomRenderer = new window.PokemonDinoArt.BedroomSceneRenderer(
        $("bedroomCanvas"),
        (dino) => wakeSleepingDino(dino)
      );
    }
  }

  function ensureShopRenderer() {
    if (!state.shopRenderer && $("shopCanvas")) {
      state.shopRenderer = new window.PokemonDinoArt.ShopSceneRenderer($("shopCanvas"));
    }
    if (state.shopRenderer && state.dashboard?.partner) {
      state.shopRenderer.setState(state.shopDept, state.dashboard.partner);
    }
  }

  function ensureHealthRenderer() {
    if (!state.healthRenderer && $("healthCanvas")) {
      state.healthRenderer = new window.PokemonDinoArt.HealthCenterSceneRenderer($("healthCanvas"));
    }
    if (state.healthRenderer && state.dashboard?.partner) {
      state.healthRenderer.setDino(state.dashboard.partner);
    }
  }

  function splitOwnedDinosByTime(dash) {
    const ownedMap = dash?.collection?.owned_map || {};
    const allOwned = (dash?.catalogs?.dinos || []).filter((d) => ownedMap[d.id]);
    const awake = [];
    const sleeping = [];
    allOwned.forEach((d) => {
      if (state.sleepingByUser[d.id]) {
        sleeping.push(d);
      } else if (state.wokenByTime[d.id]) {
        awake.push(d);
      } else {
        const times = d.active_times || ["day", "sunset"];
        if (times.includes(state.timeMode)) awake.push(d);
        else sleeping.push(d);
      }
    });
    return { allOwned, awake, sleeping };
  }

  function syncIslandState(dash) {
    if (!dash) return;
    const ownedMap = dash.collection?.owned_map || {};
    const { awake, sleeping } = splitOwnedDinosByTime(dash);
    const enrich = (d) => {
      const o = ownedMap[d.id] || {};
      return {
        ...d,
        dino_level: o.dino_level || 1,
        dino_xp: o.dino_xp || 0,
        care_status: o.care_status || "normal",
        personality_id: o.personality_id || d.personality_id,
      };
    };
    const awakeEnriched = awake.map(enrich);
    const sleepingEnriched = sleeping.map(enrich);
    const partnerAwake = dash.partner && awakeEnriched.some((d) => d.id === dash.partner.id);
    const islandPartner = partnerAwake ? dash.partner : null;
    if (state.islandRenderer) {
      state.islandRenderer.setShowAllOwned(state.showAllOwned);
      state.islandRenderer.updateState(islandPartner, dash.player.unlocked_items, awakeEnriched, dash.player.island_layout || {});
    }
    if (state.restaurantRenderer && dash.partner) state.restaurantRenderer.setDino(dash.partner);
    if (state.playroomRenderer && dash.partner) state.playroomRenderer.setDino(dash.partner);
    if (state.bedroomRenderer) {
      state.bedroomRenderer.setState(sleepingEnriched, state.timeMode, dash.partner?.room_layout, dash.catalogs?.furniture || []);
    }
    if (state.shopRenderer && dash.partner) state.shopRenderer.setState(state.shopDept, dash.partner);
    if (state.healthRenderer && dash.partner) state.healthRenderer.setDino(dash.partner);
    const pill = $("islandOwnedPill");
    if (pill) {
      const timeIcons = { day: "☀️ 晴空", sunset: "🌅 夕陽", night: "🌙 星夜" };
      const shownCount = state.showAllOwned ? awakeEnriched.length : (islandPartner ? 1 : 0);
      pill.textContent = `${timeIcons[state.timeMode] || ""}｜島上活動 ${shownCount} 隻・💤 休息睡覺 ${sleepingEnriched.length} 隻`;
    }
  }

  async function loadPatientDashboard() {
    const dash = await api("/api/patient/dashboard");
    state.dashboard = dash;
    ensureIslandRenderer();
    syncIslandState(dash);
    populatePersonalityFilter(dash.catalogs.personalities);
    renderPatientDashboard(dash);
  }

  function populatePersonalityFilter(personalities) {
    const spSel = $("dexFilterSpecies");
    if (spSel && spSel.options.length <= 1 && state.dashboard?.catalogs?.dinos) {
      const speciesSet = [...new Set(state.dashboard.catalogs.dinos.map((d) => d.species_name))];
      speciesSet.forEach((sp) => {
        const opt = document.createElement("option");
        opt.value = sp;
        opt.textContent = sp;
        spSel.appendChild(opt);
      });
    }
  }

  function renderPatientDashboard(dash) {
    syncIslandState(dash);
    $("headerLevelPill").textContent = dash.player.level.name;
    $("headerXpPill").textContent = `XP ${dash.player.xp}`;
    $("headerCoinPill").textContent = `🪙 ${dash.player.coins} 恐龍幣`;
    $("headerDexPill").textContent = `📖 圖鑑 ${dash.collection.owned_count}/${dash.collection.total_count}`;

    const streak = dash.stats.streak_days;
    if (dash.today_progress_pct === 100 && dash.tasks.length > 0) {
      $("encourageTitle").textContent = "太棒了！今日復健任務全部完成！";
      $("encourageSubtitle").textContent = "快去「恐龍島與夥伴」、「每日神秘任務」與「恐龍蛋孵化」領取驚喜吧！";
    } else if (streak >= 3) {
      $("encourageTitle").textContent = `你已經連續復健 ${streak} 天了！`;
      $("encourageSubtitle").textContent = `${dash.partner.name} 正在恐龍島上為你加油！`;
    } else {
      $("encourageTitle").textContent = "今天完成一點點也是進步！";
      $("encourageSubtitle").textContent = "休息一天也不會扣光獎勵，照自己的步調慢慢來。";
    }

    const rem = dash.reminders;
    evaluateReminderState(dash, false);

    // Tab 1: 今日復健
    $("todayDateLabel").textContent = `日期：${dash.today}`;
    $("todayProgressText").textContent = `${dash.today_progress_pct}%`;
    $("todayProgressFill").style.width = `${dash.today_progress_pct}%`;

    const p = dash.partner;
    $("sidePartnerName").textContent = p.name;
    $("sidePartnerPersonality").textContent = `${p.personality.name}・${p.species_name}`;
    if ($("sideDinoLevelBadge")) {
      $("sideDinoLevelBadge").textContent = `Lv.${p.dino_level || 1} ${p.dino_stage || "🐣 幼年期"}`;
    }
    refreshSidePartnerArt();
    $("sidePartnerQuote").textContent = `「${p.personality.lines.daily_greeting}」`;

    const list = $("patientTaskList");
    list.innerHTML = "";
    if (dash.tasks.length === 0) {
      list.innerHTML = `<div class="card-subtle">今天尚未指派復健任務，可以先去「恐龍島與夥伴」晃晃！</div>`;
    } else {
      dash.tasks.forEach((task) => {
        const rep = task.today_report;
        const isDone = rep && rep.status === "completed";
        const isPartial = rep && rep.status === "partial";
        const unitLabel = task.unit === "seconds" ? "秒" : "下";
        const card = document.createElement("div");
        card.className = `task-card ${isDone ? "done" : ""}`;
        card.innerHTML = `
          <div class="between">
            <div>
              <strong style="font-size:1.1rem;">${isDone ? "✅ " : isPartial ? "🟡 " : "⬜ "}${escapeHtml(task.exercise_name)}</strong>
              ${task.is_custom ? '<span class="pill" style="margin-left:6px;">自訂運動</span>' : ""}
            </div>
            <span class="pill ${isDone ? "pill-ok" : isPartial ? "pill-warn" : ""}">
              ${isDone ? (rep.therapist_confirmed ? "治療師已確認 ✓" : "今日已完成") : isPartial ? `部分完成 (${rep.actual_sets}/${task.sets} 組)` : rep ? "已回報未完成" : "尚未完成"}
            </span>
          </div>
          <div class="row-flex">
            <span class="dosage-banner">🎯 每組 ${task.dosage_value} ${unitLabel} × ${task.sets} 組（每日 ${task.daily_frequency} 次）</span>
          </div>
          <div style="font-size:0.95rem;"><strong>動作說明：</strong>${escapeHtml(task.instructions)}</div>
          ${task.precautions ? `<div style="font-size:0.9rem; color:#8c3b00;"><strong>⚠️ 注意事項：</strong>${escapeHtml(task.precautions)}</div>` : ""}
          ${task.custom_notes ? `<div style="font-size:0.9rem; color:var(--info);"><strong>🩺 治療師叮嚀：</strong>${escapeHtml(task.custom_notes)}</div>` : ""}
          <div class="row-flex" style="margin-top:4px;">
            <button type="button" class="btn btn-primary start-ex-btn">🦕 開始運動（夥伴陪練）</button>
            <button type="button" class="btn btn-accent report-ex-btn">${rep ? "✏️ 修改回報／補傳影片" : "✔️ 完成打勾與回報"}</button>
          </div>
        `;
        card.querySelector(".start-ex-btn").addEventListener("click", () => {
          window.dinoVoice.playClick();
          openExerciseModal(task);
        });
        card.querySelector(".report-ex-btn").addEventListener("click", () => {
          window.dinoVoice.playClick();
          openReportModal(task, rep ? rep.actual_sets : task.sets, rep ? rep.status : "completed");
        });
        list.appendChild(card);
      });
    }

    renderIslandAndPartnerTab(dash);
    renderPartnerTab(dash);
    renderDexTab(dash);
    renderMysteryTab(dash);
    renderEggsTab(dash);
    renderAchievementsTab(dash);
    if (state.activePatientTab === "restaurant") renderRestaurantModal();
    if (state.activePatientTab === "playroom") renderPlayroomModal();
    if (state.activePatientTab === "bedroom") renderBedroomModal();
    if (state.activePatientTab === "shop") renderShopTab(dash);
    if (state.activePatientTab === "decor") renderDecorTab(dash);
    if (state.activePatientTab === "health") renderHealthTab(dash);
    if (state.activePatientTab === "backpack") renderBackpackTab(dash);
  }

  function renderIslandAndPartnerTab(dash) {
    const p = dash.partner;
    $("partnerDexBadge").textContent = `#${String(p.dex_number).padStart(3, "0")}`;
    $("partnerRarityBadge").className = `pill rarity-${p.rarity}`;
    $("partnerRarityBadge").textContent = RARITY_LABELS[p.rarity] || p.rarity;
    $("partnerPersonalityBadge").textContent = `${p.personality.name}（${p.personality.tag}）`;
    $("partnerAffectionBadge").textContent = `💖 親密度 ${p.affection}`;
    $("partnerTitle").textContent = p.name;
    $("partnerMetaLine").textContent = `種類：${p.species_name} ｜ ${p.backstory}`;

    if ($("partnerDinoLevelBadge")) $("partnerDinoLevelBadge").textContent = `Lv.${p.dino_level || 1}`;
    if ($("partnerDinoStageBadge")) $("partnerDinoStageBadge").textContent = p.dino_stage || "🐣 幼年期";
    const dxp = p.dino_level_progress ?? 0;
    const dreq = p.dino_level_req ?? 30;
    if ($("partnerDinoXpText")) $("partnerDinoXpText").textContent = `${dxp} / ${dreq} 成長經驗（總計 ${p.dino_xp || 0}）`;
    if ($("partnerDinoXpFill")) $("partnerDinoXpFill").style.width = `${Math.min(100, Math.round((dxp / dreq) * 100))}%`;

    if ($("partnerVoiceStyle")) $("partnerVoiceStyle").textContent = `聲線設定：${p.personality.voice.style}（已串接台灣自然中文真人感語音）`;

    const unlockedItems = new Set(dash.player.unlocked_items || []);
    const islandLayout = dash.player.island_layout || {};
    const shopGrid = $("islandShopGrid");
    shopGrid.innerHTML = "";
    dash.catalogs.island_items.forEach((item) => {
      const owned = unlockedItems.has(item.id);
      const isHidden = Boolean(islandLayout[item.id]?.hidden);
      const isMoving = state.placingIslandItem === item.id;
      const imgSrc = item.image || `/assets/island/props/${item.id}.png`;
      const el = document.createElement("div");
      el.className = `shop-item ${owned ? "owned" : ""}`;
      el.innerHTML = `
        <div style="width:100%; text-align:center;">
          <div style="height:96px; display:flex; align-items:center; justify-content:center; margin-bottom:6px; background:#f8fafc; border-radius:10px; border:1px solid #e2e8f0;">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name)}" style="max-width:118px; max-height:88px; object-fit:contain; filter:drop-shadow(0 4px 6px rgba(15,23,42,0.16));" />
          </div>
          <div class="between" style="gap:6px;">
            <span class="pill">${escapeHtml(item.category)}</span>
            ${owned ? `<span class="pill ${isHidden ? "pill-warn" : "pill-ok"}" style="font-size:0.74rem;">${isHidden ? "已收起" : "已擺放"}</span>` : ""}
          </div>
          <div style="font-weight:800; margin-top:6px; text-align:left;">${escapeHtml(item.name)}</div>
          <div style="font-size:0.82rem; color:var(--muted); text-align:left;">${escapeHtml(item.desc)}</div>
        </div>
        ${owned ? `
          <div class="row-flex" style="width:100%; gap:6px; margin-top:auto;">
            <button type="button" class="btn btn-sm ${isMoving ? "btn-accent" : "btn-info"} move-island-prop-btn" style="flex:1;">
              ${isMoving ? "📍 請點地圖..." : "📍 移動位置"}
            </button>
            <button type="button" class="btn btn-sm toggle-island-prop-btn" style="flex:1;">
              ${isHidden ? "👁️ 擺上島嶼" : "📦 先收起"}
            </button>
          </div>
        ` : `
          <button type="button" class="btn btn-sm btn-accent buy-island-prop-btn" style="width:100%; margin-top:auto;">
            🪙 ${item.cost} 購買建造
          </button>
        `}
      `;
      if (!owned) {
        el.querySelector(".buy-island-prop-btn").addEventListener("click", () => buyIslandItem(item.id));
      } else {
        el.querySelector(".move-island-prop-btn").addEventListener("click", () => {
          window.dinoVoice.playClick();
          startPlaceIslandProp(item);
        });
        el.querySelector(".toggle-island-prop-btn").addEventListener("click", () => {
          window.dinoVoice.playClick();
          saveIslandPropLayout(item.id, { hidden: !isHidden });
        });
      }
      shopGrid.appendChild(el);
    });
  }

  function startPlaceIslandProp(item) {
    state.placingIslandItem = item.id;
    if (state.islandRenderer) state.islandRenderer.placingItemId = item.id;
    $("islandPlaceText").textContent = `📍 請點擊下方恐龍島地圖來擺放「${item.name}」！`;
    $("islandPlaceBanner")?.classList.remove("hidden");
    $("islandCanvas")?.scrollIntoView({ behavior: "smooth", block: "center" });
    renderIslandAndPartnerTab(state.dashboard);
  }

  function stopPlaceIslandProp() {
    state.placingIslandItem = null;
    if (state.islandRenderer) state.islandRenderer.placingItemId = null;
    $("islandPlaceBanner")?.classList.add("hidden");
    if (state.dashboard) renderIslandAndPartnerTab(state.dashboard);
  }

  async function saveIslandPropLayout(itemId, patch) {
    try {
      const res = await api("/api/patient/island/layout", {
        method: "POST",
        body: JSON.stringify({ item_id: itemId, ...patch }),
      });
      state.dashboard = res.dashboard;
      stopPlaceIslandProp();
      syncIslandState(res.dashboard);
      renderPatientDashboard(res.dashboard);
      window.dinoVoice.playCheck();
      if (patch.reset) {
        showToast("🔄 已重設全部島嶼裝飾預設位置！");
      } else if ("hidden" in patch) {
        showToast(patch.hidden ? "📦 已暫時收起該裝飾" : "✨ 已重新擺放到恐龍島上！");
      } else {
        showToast("✨ 已成功移動並儲存島嶼裝飾位置！");
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  $("cancelPlaceIslandBtn")?.addEventListener("click", () => {
    window.dinoVoice.playClick();
    stopPlaceIslandProp();
  });
  $("resetIslandLayoutBtn")?.addEventListener("click", () => {
    window.dinoVoice.playClick();
    saveIslandPropLayout(null, { reset: true });
  });

  function renderStatMetersHtml(p) {
    const meters = [
      { label: "⚡ 活力值", val: p.vitality ?? 85, max: 100, color: "#f59e0b" },
      { label: "💚 健康值", val: p.health ?? 90, max: 100, color: "#16a34a" },
      { label: "😊 心情值", val: p.mood ?? 85, max: 100, color: "#3b82f6" },
      { label: "💖 親密度", val: p.affection ?? 20, max: 1000, color: "#ec4899" },
    ];
    return meters.map((m) => {
      const pct = Math.max(4, Math.min(100, Math.round((m.val / m.max) * 100)));
      return `
        <div class="stat-meter">
          <div class="stat-meter-head"><span>${m.label}</span><span>${m.val} / ${m.max}</span></div>
          <div class="stat-meter-track"><div class="stat-meter-fill" style="width:${pct}%; background:${m.color};"></div></div>
        </div>
      `;
    }).join("");
  }

  function renderPartnerTab(dash) {
    if (!dash?.partner || !$("partnerPageStage")) return;
    const p = dash.partner;
    $("partnerPageName").textContent = `${p.name}（Lv.${p.dino_level || 1} ${p.dino_stage || ""}）`;
    $("partnerPagePersPill").textContent = `${p.personality.name}・${p.personality.tag}`;
    $("partnerPageCarePill").textContent = p.care_label || "精神飽滿";
    $("partnerPageCarePill").className = `pill ${p.care_status === "normal" ? "pill-ok" : p.care_status === "deep_sleep" ? "rarity-epic" : "pill-warn"}`;
    $("partnerPageCareHint").textContent = p.care_hint || "";
    $("partnerStatMeters").innerHTML = renderStatMetersHtml(p);
    $("partnerPageStage").innerHTML = window.PokemonDinoArt.renderDinoSVG(p, {
      size: 185, animClass: p.care_status === "deep_sleep" ? "" : "dino-anim-idle",
      mood: p.care_status === "deep_sleep" ? "sleeping" : null,
      dinoLevel: p.dino_level || 1,
    });
    $("partnerVoiceStyle").textContent = `聲線：${p.personality.voice.style} ｜ 行為特色：${p.personality.behavior_trait || ""}`;
    if ($("partnerPageQuote")) {
      $("partnerPageQuote").textContent = `「${p.personality.lines?.daily_greeting || p.personality.lines?.first_meet || ""}」`;
    }

    const quickVoices = $("partnerQuickVoiceButtons");
    quickVoices.innerHTML = "";
    VOICE_TRIGGER_LABELS.forEach(([key, lbl]) => {
      const line = p.personality.lines?.[key];
      if (!line) return;
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-sm btn-info";
      b.textContent = `🔊 ${lbl}`;
      b.addEventListener("click", () => {
        const spoken = window.dinoVoice.playDinoVoice(p, p.personality, key, line);
        $("partnerBubble").textContent = spoken;
        if ($("partnerPageQuote")) $("partnerPageQuote").textContent = `「${spoken}」`;
        showToast(`🎙️ ${spoken}`);
      });
      quickVoices.appendChild(b);
    });
  }

  function renderRestaurantModal() {
    const dash = state.dashboard;
    if (!dash?.partner) return;
    const p = dash.partner;
    const foodInv = dash.backpack?.food || {};
    ensureRestaurantRenderer();
    $("restaurantFoodMeta").innerHTML = `夥伴：<strong>${escapeHtml(p.name)}</strong>（${escapeHtml(p.personality.name)}） ｜ ❤️ 最愛：<strong>${escapeHtml(p.fav_food)}</strong> ｜ 😖 討厭：<strong>${escapeHtml(p.disliked_food)}</strong> ｜ 🪙 恐龍幣：<strong>${dash.player.coins}</strong>`;
    const list = $("restaurantFoodList");
    list.innerHTML = "";
    dash.catalogs.foods.forEach((f) => {
      const stock = foodInv[f.id] || 0;
      const isFav = f.name === p.fav_food;
      const isDisliked = f.name === p.disliked_food;
      const card = document.createElement("div");
      card.className = "item-icon-card";
      card.innerHTML = `
        <div>${window.PokemonDinoArt.renderFoodSVG(f.id, 52)}</div>
        <strong>${escapeHtml(f.name)}</strong>
        <div class="row-flex" style="justify-content:center; gap:4px;">
          ${isFav ? '<span class="pill pill-ok">最愛!</span>' : ""}
          ${isDisliked ? '<span class="pill pill-warn">討厭</span>' : ""}
          <span class="pill ${stock > 0 ? "pill-info" : ""}">🎒 庫存 ${stock}</span>
        </div>
        <div style="font-size:0.78rem; color:var(--muted);">⚡+${f.vitality} 💚+${f.health} 😊+${f.mood}</div>
        <button type="button" class="btn btn-sm ${stock > 0 ? "btn-primary" : "btn-accent"}" style="width:100%; margin-top:auto;">
          ${stock > 0 ? "🍽️ 從背包餵食" : `🛍️ 買來餵 (${f.cost}幣)`}
        </button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (stock > 0) interactPartner("feed", f.id, false);
        else openShopConfirmModal("food", f);
      });
      list.appendChild(card);
    });
  }

  function renderPlayroomModal() {
    const dash = state.dashboard;
    if (!dash?.partner) return;
    ensurePlayroomRenderer();
    const unlockedToys = new Set(dash.player.unlocked_toys || ["toy_ball"]);
    if (!unlockedToys.has(state.lastToyId)) {
      state.lastToyId = dash.player.unlocked_toys?.[0] || "toy_ball";
    }
    const equippedToy = (dash.catalogs.toys || []).find((t) => t.id === state.lastToyId) || dash.catalogs.toys?.[0];
    const playStyleByToy = {
      toy_bubbles: { hint: "點擊畫布或下方按鈕，啟動泡泡機讓恐龍追逐並戳破泡泡！", equipIdle: "🫧 選泡泡機", actionBtn: "🫧 開啟泡泡機！" },
      toy_plush: { hint: "看恐龍走向玩偶、抱在胸前搖晃、坐下抱著再放開！", equipIdle: "🧸 選迷你玩偶", actionBtn: "🧸 抱抱玩偶！" },
      toy_trampoline: { hint: "看恐龍踏上彈跳床壓縮墊面並連續高跳！", equipIdle: "🎪 選彈跳床", actionBtn: "🎪 上去彈跳！" },
      toy_ball: { hint: "點擊上方地板任意位置把球丟過去撿回來！", equipIdle: "⚽ 裝備彩虹球", actionBtn: "🚀 丟出彩虹球" },
      toy_frisbee: { hint: "點擊上方地板任意位置把飛盤甩出去撿回來！", equipIdle: "🥏 裝備飛盤", actionBtn: "🚀 拋出飛盤" },
      default: { hint: "點擊下方專屬按鈕觸發恐龍趣味遊玩動畫！", equipIdle: "🎯 換這個玩具", actionBtn: "✨ 馬上遊玩！" },
    };
    if (equippedToy) {
      const copy = playStyleByToy[equippedToy.id] || playStyleByToy.default;
      state.playroomRenderer?.setEquippedEmoji(equippedToy.emoji, equippedToy.id);
      $("playroomEquipLabel").innerHTML = `🎯 已選玩具：<strong>${escapeHtml(equippedToy.name)}</strong> — ${copy.hint}`;
    }
    const modeVal = dash.care_summary?.bubble_rehab_mode || state.bubbleRehabMode || "free";
    state.bubbleRehabMode = modeVal;
    state.playroomRenderer?.setRehabMode(modeVal);
    if ($("bubbleRehabModeSelect")) $("bubbleRehabModeSelect").value = modeVal;

    const list = $("playroomToyButtons");
    list.innerHTML = "";
    (dash.catalogs.toys || []).forEach((toy) => {
      const owned = unlockedToys.has(toy.id);
      const isSelected = owned && toy.id === state.lastToyId;
      const copy = playStyleByToy[toy.id] || playStyleByToy.default;
      const card = document.createElement("div");
      card.className = `item-icon-card ${isSelected ? "selected" : ""}`;
      card.innerHTML = `
        <div>${window.PokemonDinoArt.renderToySVG(toy.id, 52)}</div>
        <strong>${escapeHtml(toy.name)}</strong>
        <span class="pill pill-info">💖+${toy.affection} 😊+${toy.mood || 10}</span>
        <div style="font-size:0.78rem; color:var(--muted);">${escapeHtml(toy.desc)}</div>
        <div class="row-flex" style="width:100%; margin-top:auto;">
          ${owned ? `<button type="button" class="btn btn-sm ${isSelected ? "btn-info" : ""} equip-toy-btn" style="flex:1;">${isSelected ? "✅ 使用中" : copy.equipIdle}</button>` : ""}
          <button type="button" class="btn btn-sm ${owned ? "btn-primary" : "btn-accent"} action-toy-btn" style="flex:1;">
            ${owned ? copy.actionBtn : `🛍️ 🪙${toy.cost}`}
          </button>
        </div>
      `;
      if (owned) {
        card.querySelector(".equip-toy-btn").addEventListener("click", () => {
          window.dinoVoice.playClick();
          state.lastToyId = toy.id;
          renderPlayroomModal();
          $("playroomBubble").textContent = `已切換成 ${toy.name}！${copy.hint}`;
        });
      }
      card.querySelector(".action-toy-btn").addEventListener("click", () => {
        if (owned) playWithToy(toy.id);
        else openShopConfirmModal("toy", toy);
      });
      list.appendChild(card);
    });
  }

  function renderBedroomModal() {
    const dash = state.dashboard;
    if (!dash) return;
    ensureBedroomRenderer();
    const { awake, sleeping } = splitOwnedDinosByTime(dash);
    const ownedMap = dash.collection?.owned_map || {};
    const sleepingEnriched = sleeping.map((d) => ({ ...d, care_status: ownedMap[d.id]?.care_status || "normal" }));
    state.bedroomRenderer?.setState(sleepingEnriched, state.timeMode, dash.partner?.room_layout, dash.catalogs?.furniture || []);
    const timeLabels = { day: "☀️ 晴空白天", sunset: "🌅 夕陽黃昏", night: "🌙 星夜夜晚" };
    $("bedroomStatusMeta").innerHTML = `目前時段：<strong>${timeLabels[state.timeMode] || state.timeMode}</strong> ｜ 💤 休息睡覺中：<strong>${sleeping.length} 隻</strong> ｜ 🏝️ 島上活動中：<strong>${awake.length} 隻</strong>`;

    const list = $("bedroomDinoList");
    list.innerHTML = "";
    sleeping.forEach((d) => {
      const pMeta = dash.catalogs.personalities[ownedMap[d.id]?.personality_id || d.personality_id] || {};
      const row = document.createElement("div");
      row.className = "card-subtle between";
      row.innerHTML = `
        <div>
          <strong>💤 ${escapeHtml(d.name)}</strong>
          <span class="pill pill-info" style="margin-left:4px;">${escapeHtml(pMeta.name || "")}</span>
          <div style="font-size:0.8rem; color:var(--muted);">休息恢復活力中（點擊叫醒或看牠翻身）</div>
        </div>
        <button type="button" class="btn btn-sm btn-primary">⏰ 叫牠起床</button>
      `;
      row.querySelector("button").addEventListener("click", () => wakeSleepingDino(d));
      list.appendChild(row);
    });
    awake.forEach((d) => {
      const pMeta = dash.catalogs.personalities[ownedMap[d.id]?.personality_id || d.personality_id] || {};
      const row = document.createElement("div");
      row.className = "card-subtle between";
      row.innerHTML = `
        <div>
          <strong>🏝️ ${escapeHtml(d.name)}</strong>
          <span class="pill pill-ok" style="margin-left:4px;">島上活動中</span>
          <span class="pill" style="margin-left:4px;">${escapeHtml(pMeta.name || "")}</span>
        </div>
        <button type="button" class="btn btn-sm">🌙 哄牠睡覺</button>
      `;
      row.querySelector("button").addEventListener("click", async () => {
        window.dinoVoice.playSleepChime();
        state.sleepingByUser[d.id] = true;
        delete state.wokenByTime[d.id];
        await interactPartner("sleep", null, false, d.id);
        renderBedroomModal();
      });
      list.appendChild(row);
    });
  }

  document.querySelectorAll(".bed-action-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.bedact;
      const dash = state.dashboard;
      if (!dash?.partner) return;
      ensureBedroomRenderer();
      state.bedroomRenderer?.triggerBedAction(act);
      if (act === "cuddle") {
        window.dinoVoice.playToySound("toy_plush");
        interactPartner("cuddle_plush");
      } else {
        window.dinoVoice.playPetSound();
        const line = act === "yawn" ? (dash.partner.personality.lines?.tired_react || "哈啊…好想多睡一會兒…") : (dash.partner.personality.lines?.sleep_react || "好舒服喔…Zzz");
        $("bedroomBubble").textContent = `${dash.partner.name}：「${line}」`;
        window.dinoVoice.playDinoVoice(dash.partner, dash.partner.personality, "sleep_react", line);
      }
    });
  });

  function renderShopTab(dash) {
    if (!dash) return;
    ensureShopRenderer();
    $("shopCoinReadout").textContent = `🪙 ${dash.player.coins}`;
    document.querySelectorAll(".shop-dept-btn").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.dept === state.shopDept);
    });
    state.shopRenderer?.setState(state.shopDept, dash.partner);

    const grid = $("shopShelfGrid");
    grid.innerHTML = "";
    const bp = dash.backpack || {};

    if (state.shopDept === "food") {
      (dash.catalogs.foods || []).forEach((f) => {
        const qty = bp.food?.[f.id] || 0;
        const card = document.createElement("div");
        card.className = "item-icon-card";
        card.innerHTML = `
          <div>${window.PokemonDinoArt.renderFoodSVG(f.id, 54)}</div>
          <strong>${escapeHtml(f.name)}</strong>
          <span class="pill">🎒 背包已有 ${qty}</span>
          <div style="font-size:0.78rem; color:var(--muted);">${escapeHtml(f.desc)}</div>
          <button type="button" class="btn btn-sm btn-accent" style="width:100%; margin-top:auto;">🪙 ${f.cost} 查看購買</button>
        `;
        card.querySelector("button").addEventListener("click", () => openShopConfirmModal("food", f));
        grid.appendChild(card);
      });
    } else if (state.shopDept === "toy") {
      const ownedToys = new Set(dash.player.unlocked_toys || []);
      (dash.catalogs.toys || []).forEach((t) => {
        const owned = ownedToys.has(t.id);
        const card = document.createElement("div");
        card.className = `item-icon-card ${owned ? "selected" : ""}`;
        card.innerHTML = `
          <div>${window.PokemonDinoArt.renderToySVG(t.id, 54)}</div>
          <strong>${escapeHtml(t.name)}</strong>
          <span class="pill ${owned ? "pill-ok" : "pill-info"}">${owned ? "✅ 已擁有" : `💖+${t.affection} 😊+${t.mood || 10}`}</span>
          <div style="font-size:0.78rem; color:var(--muted);">${escapeHtml(t.desc)}</div>
          <button type="button" class="btn btn-sm ${owned ? "" : "btn-accent"}" style="width:100%; margin-top:auto;" ${owned ? "disabled" : ""}>
            ${owned ? "已收藏解鎖" : `🪙 ${t.cost} 購買解鎖`}
          </button>
        `;
        if (!owned) card.querySelector("button").addEventListener("click", () => openShopConfirmModal("toy", t));
        grid.appendChild(card);
      });
    } else {
      const ownedFurn = bp.furniture || {};
      (dash.catalogs.furniture || []).forEach((fn) => {
        const owned = Boolean(fn.starter || ownedFurn[fn.id] > 0);
        const card = document.createElement("div");
        card.className = `item-icon-card ${owned ? "selected" : ""}`;
        card.innerHTML = `
          <div>${window.PokemonDinoArt.renderFurnitureSVG(fn, 54)}</div>
          <strong>${escapeHtml(fn.name)}</strong>
          <span class="pill">${escapeHtml(fn.slot_name)}</span>
          <div style="font-size:0.78rem; color:var(--muted);">${escapeHtml(fn.desc)}</div>
          <button type="button" class="btn btn-sm ${owned ? "" : "btn-accent"}" style="width:100%; margin-top:auto;" ${owned ? "disabled" : ""}>
            ${owned ? "✅ 已擁有（可至裝潢使用）" : `🪙 ${fn.cost} 購買家具`}
          </button>
        `;
        if (!owned) card.querySelector("button").addEventListener("click", () => openShopConfirmModal("furniture", fn));
        grid.appendChild(card);
      });
    }
  }

  document.querySelectorAll(".shop-dept-btn").forEach((b) => {
    b.addEventListener("click", () => {
      window.dinoVoice.playClick();
      state.shopDept = b.dataset.dept;
      renderShopTab(state.dashboard);
    });
  });

  function openShopConfirmModal(category, item) {
    state.shopConfirmCtx = { category, item };
    const coins = state.dashboard?.player?.coins ?? 0;
    const bp = state.dashboard?.backpack || {};
    $("shopConfirmTitle").textContent = `購買「${item.name}」`;
    if (category === "food") $("shopConfirmArt").innerHTML = window.PokemonDinoArt.renderFoodSVG(item.id, 78);
    else if (category === "toy") $("shopConfirmArt").innerHTML = window.PokemonDinoArt.renderToySVG(item.id, 78);
    else if (category === "care") $("shopConfirmArt").innerHTML = window.PokemonDinoArt.renderCareSVG(item.id, 78);
    else $("shopConfirmArt").innerHTML = window.PokemonDinoArt.renderFurnitureSVG(item, 78);

    $("shopConfirmDesc").textContent = item.desc;
    const multi = category === "food" || category === "care";
    $("shopConfirmQtyRow").classList.toggle("hidden", !multi);
    $("shopConfirmQty").value = 1;
    const ownQty = category === "food" ? (bp.food?.[item.id] || 0) : category === "care" ? (bp.care?.[item.id] || 0) : 0;
    $("shopConfirmMeta").innerHTML = `價格：<strong>🪙 ${item.cost} 恐龍幣</strong> ｜ 目前擁有金幣：<strong>${coins}</strong>${multi ? ` ｜ 背包現有：<strong>${ownQty}</strong>` : ""}`;
    $("shopConfirmModalBackdrop").classList.remove("hidden");
  }

  $("closeShopConfirmBtn")?.addEventListener("click", () => $("shopConfirmModalBackdrop").classList.add("hidden"));
  $("cancelShopConfirmBtn")?.addEventListener("click", () => $("shopConfirmModalBackdrop").classList.add("hidden"));
  $("confirmShopBuyBtn")?.addEventListener("click", async () => {
    if (!state.shopConfirmCtx) return;
    const { category, item } = state.shopConfirmCtx;
    const qty = category === "food" || category === "care" ? Math.max(1, Number($("shopConfirmQty").value || 1)) : 1;
    try {
      $("confirmShopBuyBtn").disabled = true;
      const res = await api("/api/patient/shop/buy", {
        method: "POST",
        body: JSON.stringify({ category, item_id: item.id, qty }),
      });
      window.dinoVoice.playBuy();
      $("shopConfirmModalBackdrop").classList.add("hidden");
      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
      showToast(`🛍️ 成功購買 ${item.name} ×${qty}，已存入背包！`);
    } catch (err) {
      showToast(err.message);
    } finally {
      $("confirmShopBuyBtn").disabled = false;
    }
  });

  function renderDecorTab(dash) {
    if (!dash || !$("decorDinoSelect")) return;
    const ownedIds = Object.keys(dash.collection?.owned_map || {});
    const sel = $("decorDinoSelect");
    const prevVal = state.decorDinoId || dash.partner?.id || ownedIds[0];
    sel.innerHTML = "";
    (dash.catalogs.dinos || []).filter((d) => ownedIds.includes(d.id)).forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d.id; opt.textContent = d.name;
      sel.appendChild(opt);
    });
    if (ownedIds.includes(prevVal)) sel.value = prevVal;
    state.decorDinoId = sel.value;

    const layout = { ...(dash.room_layouts?.[state.decorDinoId] || dash.partner?.room_layout || { bed_id: "bed_classic", rug_id: "rug_pastel", wall_id: "wall_warm", curtain_id: "curtain_cream", decor_id: "decor_lamp", placed_toys: ["toy_ball"] }) };
    state.decorDraft = layout;

    const ownedFurn = dash.backpack?.furniture || {};
    const slots = [["bed", "🛏️ 床鋪"], ["rug", "🧶 地毯"], ["wall", "🎨 牆面"], ["curtain", "🪟 窗簾"], ["decor", "🖼️ 裝飾品"]];
    const grid = $("decorEditorGrid");
    grid.innerHTML = "";

    slots.forEach(([slot, label]) => {
      const box = document.createElement("div");
      box.className = "card-subtle";
      box.innerHTML = `<h4 style="margin:0 0 8px;">${label}</h4><div class="row-flex"></div>`;
      const row = box.querySelector(".row-flex");
      (dash.catalogs.furniture || []).filter((f) => f.slot === slot).forEach((fn) => {
        const owned = Boolean(fn.starter || ownedFurn[fn.id] > 0);
        const key = `${slot}_id`;
        const active = layout[key] === fn.id;
        const b = document.createElement("button");
        b.type = "button";
        b.className = `btn btn-sm ${active ? "btn-primary" : ""}`;
        b.disabled = !owned;
        b.textContent = owned ? (active ? `✅ ${fn.name}` : fn.name) : `🔒 ${fn.name}`;
        b.addEventListener("click", () => {
          state.decorDraft[key] = fn.id;
          box.querySelectorAll("button").forEach((x) => { x.classList.remove("btn-primary"); x.textContent = x.textContent.replace("✅ ", ""); });
          b.classList.add("btn-primary");
          b.textContent = `✅ ${fn.name}`;
        });
        row.appendChild(b);
      });
      grid.appendChild(box);
    });

    const toyBox = document.createElement("div");
    toyBox.className = "card-subtle";
    toyBox.innerHTML = `<h4 style="margin:0 0 8px;">🧸 擺在地毯上的玩具 (最多3個)</h4><div class="row-flex"></div>`;
    const tRow = toyBox.querySelector(".row-flex");
    const ownedToys = new Set(dash.player?.unlocked_toys || ["toy_ball"]);
    (dash.catalogs.toys || []).filter((t) => ownedToys.has(t.id)).forEach((t) => {
      const active = (layout.placed_toys || []).includes(t.id);
      const b = document.createElement("button");
      b.type = "button";
      b.className = `btn btn-sm ${active ? "btn-info" : ""}`;
      b.textContent = `${t.emoji} ${t.name}`;
      b.addEventListener("click", () => {
        const cur = new Set(state.decorDraft.placed_toys || []);
        if (cur.has(t.id)) cur.delete(t.id);
        else if (cur.size < 3) cur.add(t.id);
        state.decorDraft.placed_toys = [...cur];
        b.classList.toggle("btn-info", cur.has(t.id));
      });
      tRow.appendChild(b);
    });
    grid.appendChild(toyBox);
  }

  $("decorDinoSelect")?.addEventListener("change", () => {
    state.decorDinoId = $("decorDinoSelect").value;
    renderDecorTab(state.dashboard);
  });
  $("saveDecorBtn")?.addEventListener("click", async () => {
    if (!state.decorDinoId || !state.decorDraft) return;
    try {
      const res = await api("/api/patient/decor/save", {
        method: "POST",
        body: JSON.stringify({ dino_id: state.decorDinoId, ...state.decorDraft }),
      });
      window.dinoVoice.playCheck();
      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
      showToast("🛋️ 房間裝潢已儲存！可以隨時查看新佈置喔！");
    } catch (err) {
      showToast(err.message);
    }
  });

  function renderHealthTab(dash) {
    if (!dash?.partner || !$("healthClinicInfo")) return;
    ensureHealthRenderer();
    const p = dash.partner;
    const cs = dash.care_summary || {};
    $("toggleMedicalPauseBtn").textContent = cs.rehab_paused_care ? "🛡️ 目前已開啟醫療休養保護（點此恢復）" : "🛡️ 開啟醫療休養保護（休息不扣分）";
    $("toggleMedicalPauseBtn").className = `btn btn-sm ${cs.rehab_paused_care ? "btn-primary" : ""}`;

    $("healthClinicInfo").innerHTML = `
      <div class="row-flex" style="margin-bottom:8px;">
        <strong>${escapeHtml(p.name)}</strong>
        <span class="pill ${p.care_status === "normal" ? "pill-ok" : "pill-warn"}">${escapeHtml(p.care_label || "精神飽滿")}</span>
      </div>
      ${renderStatMetersHtml(p)}
      <div style="font-size:0.82rem; color:var(--muted); margin-top:6px;">
        未完成應復健日累積：<strong>${p.missed_rehab_days || 0}</strong> 天（第2天起打哈欠，第7天需照護，第14天深度休眠；休息日與暫停期不計算）
      </div>
    `;

    $("healthFreeRestBtn").disabled = !p.free_rest_available;
    $("healthFreeRestBtn").textContent = p.free_rest_available ? "🛌 休息病房免費休息 (+活力+健康)" : "✅ 今日病房休息已完成";
    $("healthDailyCareBtn").disabled = Boolean(cs.daily_care_claimed);
    $("healthDailyCareBtn").textContent = cs.daily_care_claimed ? "✅ 今日日常照護已完成" : "✨ 今日免費梳毛照護 (+15全狀態)";

    const careInv = dash.backpack?.care || {};
    const list = $("healthCareList");
    list.innerHTML = "";
    (dash.catalogs.care_items || []).forEach((ci) => {
      const qty = careInv[ci.id] || 0;
      const card = document.createElement("div");
      card.className = "item-icon-card";
      card.innerHTML = `
        <div>${window.PokemonDinoArt.renderCareSVG(ci.id, 48)}</div>
        <strong>${escapeHtml(ci.name)}</strong>
        <span class="pill ${qty > 0 ? "pill-info" : ""}">🎒 持有 ${qty}</span>
        <div style="font-size:0.76rem; color:var(--muted);">${escapeHtml(ci.desc)}</div>
        <div class="row-flex" style="width:100%; margin-top:auto;">
          ${qty > 0 ? `<button type="button" class="btn btn-sm btn-primary use-care-btn" style="flex:1;">🧪 使用</button>` : ""}
          <button type="button" class="btn btn-sm btn-accent buy-care-btn" style="flex:1;">🪙${ci.cost}</button>
        </div>
      `;
      if (qty > 0) {
        card.querySelector(".use-care-btn").addEventListener("click", () => useHealthAction("care_item", ci.id));
      }
      card.querySelector(".buy-care-btn").addEventListener("click", () => openShopConfirmModal("care", ci));
      list.appendChild(card);
    });
  }

  async function useHealthAction(mode, careId = null) {
    try {
      const res = await api("/api/patient/health/use", {
        method: "POST",
        body: JSON.stringify({ mode, care_id: careId, dino_id: state.dashboard?.partner?.id }),
      });
      window.dinoVoice.playHealChime();
      state.healthRenderer?.triggerHeal("💚");
      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    }
  }

  $("healthFreeRestBtn")?.addEventListener("click", () => useHealthAction("free_rest"));
  $("healthDailyCareBtn")?.addEventListener("click", () => useHealthAction("daily_care"));
  $("toggleMedicalPauseBtn")?.addEventListener("click", async () => {
    try {
      const cur = Boolean(state.dashboard?.care_summary?.rehab_paused_care);
      const res = await api("/api/patient/health/pause", {
        method: "POST",
        body: JSON.stringify({ paused: !cur }),
      });
      window.dinoVoice.playCheck();
      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
      showToast(!cur ? "🛡️ 已開啟醫療休養保護：暫停期間不會累計未完成天數！" : "☀️ 已恢復一般復健日追蹤！");
    } catch (err) {
      showToast(err.message);
    }
  });

  function renderBackpackTab(dash) {
    if (!dash || !$("backpackContent")) return;
    const bp = dash.backpack || { food: {}, toy: {}, furniture: {}, care: {} };
    const foodMap = Object.fromEntries((dash.catalogs.foods || []).map((x) => [x.id, x]));
    const toyMap = Object.fromEntries((dash.catalogs.toys || []).map((x) => [x.id, x]));
    const furnMap = Object.fromEntries((dash.catalogs.furniture || []).map((x) => [x.id, x]));
    const careMap = Object.fromEntries((dash.catalogs.care_items || []).map((x) => [x.id, x]));

    const buildSection = (title, itemsObj, catalogMap, iconFn, btnText, targetTab) => {
      const entries = Object.entries(itemsObj || {}).filter(([, q]) => q > 0);
      const sec = document.createElement("div");
      sec.className = "card-subtle";
      sec.style.marginBottom = "12px";
      sec.innerHTML = `<h3 style="margin:0 0 10px;">${title}（${entries.length} 項）</h3>`;
      if (entries.length === 0) {
        sec.innerHTML += `<p style="color:var(--muted); margin:0;">目前沒有物品，快去補充物資吧！</p>`;
        return sec;
      }
      const g = document.createElement("div");
      g.className = "grid-3";
      g.style.gap = "8px";
      entries.forEach(([id, qty]) => {
        const meta = catalogMap[id];
        if (!meta) return;
        const c = document.createElement("div");
        c.className = "item-icon-card";
        c.innerHTML = `
          <div>${iconFn(meta)}</div>
          <strong>${escapeHtml(meta.name)}</strong>
          <span class="pill pill-info">數量 ${qty}</span>
          <button type="button" class="btn btn-sm btn-primary" data-jump-ptab="${targetTab}" style="width:100%; margin-top:auto;">${btnText}</button>
        `;
        g.appendChild(c);
      });
      sec.appendChild(g);
      return sec;
    };

    const wrap = $("backpackContent");
    wrap.innerHTML = "";
    wrap.appendChild(buildSection("🍎 食物背包", bp.food, foodMap, (m) => window.PokemonDinoArt.renderFoodSVG(m.id, 46), "🍽️ 餵食點心", "restaurant"));
    wrap.appendChild(buildSection("🧸 玩具收藏", bp.toy, toyMap, (m) => window.PokemonDinoArt.renderToySVG(m.id, 46), "🎮 互動玩耍", "playroom"));
    wrap.appendChild(buildSection("💊 照護道具", bp.care, careMap, (m) => window.PokemonDinoArt.renderCareSVG(m.id, 46), "🏥 活力照護", "health"));
    wrap.appendChild(buildSection("🛋️ 房間家具", bp.furniture, furnMap, (m) => window.PokemonDinoArt.renderFurnitureSVG(m, 46), "🛋️ 佈置空間", "decor"));
  }

  async function buyIslandItem(itemId) {
    try {
      const res = await api("/api/patient/island/buy", {
        method: "POST",
        body: JSON.stringify({ item_id: itemId }),
      });
      window.dinoVoice.playBuy();
      state.dashboard = res.dashboard;
      syncIslandState(res.dashboard);
      state.islandRenderer.triggerReaction(`新建了${res.item.name}！`, 170);
      renderPatientDashboard(res.dashboard);
      showToast(`已於恐龍島建造「${res.item.name}」！`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function wakeSleepingDino(dino) {
    if (!dino) return;
    try {
      const res = await api("/api/patient/partner/interact", {
        method: "POST",
        body: JSON.stringify({ action: "wake", dino_id: dino.id }),
      });
      window.dinoVoice.playSetComplete();
      state.wokenByTime[dino.id] = true;
      delete state.sleepingByUser[dino.id];
      state.dashboard = res.dashboard;
      syncIslandState(res.dashboard);
      renderPatientDashboard(res.dashboard);
      if (state.activePatientTab === "bedroom") {
        renderBedroomModal();
        $("bedroomBubble").textContent = `${dino.name}：「${res.reply}」`;
      }
      $("partnerBubble").textContent = `${dino.name}剛起床：${res.reply}`;
      setTimeout(() => {
        window.dinoVoice.playDinoVoice(res.dino || dino, res.personality, "wake_up", res.reply);
      }, 280);
      showToast(`⏰ ${dino.name} 起床跑到恐龍島上囉！（親密度 +${res.affection_gain}）`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function playWithToy(toyId, landX = null, landY = null) {
    try {
      state.lastToyId = toyId;
      const goldenBonus = toyId === "toy_bubbles" ? 1 : 0;
      const res = await api("/api/patient/toys/play", {
        method: "POST",
        body: JSON.stringify({
          toy_id: toyId,
          golden_pops: goldenBonus,
          last_reply: state.lastToyReplies[toyId] || "",
        }),
      });
      state.lastToyReplies[toyId] = res.reply;
      state.dashboard = res.dashboard;
      syncIslandState(res.dashboard);
      renderPatientDashboard(res.dashboard);
      const p = res.dashboard.partner;
      const toy = res.toy;
      $("partnerBubble").textContent = res.reply;
      if ($("partnerPageQuote")) $("partnerPageQuote").textContent = `「${res.reply}」`;
      refreshSidePartnerArt("happy");
      window.dinoVoice.playToySound(toyId);
      if (state.islandRenderer) {
        state.islandRenderer.triggerToyPlay(toy.emoji, toyId, res.reply);
      }
      if (state.activePatientTab === "playroom") {
        ensurePlayroomRenderer();
        renderPlayroomModal();
        const startActionLine = toyId === "toy_bubbles"
          ? `泡泡機啟動！散發彩色與金色泡泡，${p.name}正循著復健方向追逐並用鼻子戳破！`
          : toyId === "toy_plush"
            ? `${p.name}走過去抱起迷你恐龍玩偶開心磨蹭、依偎著休息！`
            : toyId === "toy_trampoline"
              ? `${p.name}踩上元氣彈跳床連續高跳、充滿活力地上下彈跳！`
              : toyId === "toy_frisbee"
                ? `${p.name}飛奔追逐星光飛盤、高跳接住並叼回來給你！`
                : `${p.name}用力推球並全力追著彈跳彩虹球跑回來！`;
        $("playroomBubble").textContent = startActionLine;
        state.playroomRenderer?.triggerThrowAndFetch(toy.emoji, toyId, landX, landY);
        setTimeout(() => {
          $("playroomBubble").textContent = res.reply;
        }, 1250);
      }
      setTimeout(() => {
        window.dinoVoice.playDinoVoice(p, p.personality, "toy_react", res.reply);
      }, 1100);
      const dxpMsg = res.dino_level_result?.dino_xp_gain ? `・恐龍+${res.dino_level_result.dino_xp_gain}EXP` : "";
      showToast(`${toy.emoji} 親密度 +${res.affection_gain}・心情 +${res.mood_gain || 10}${dxpMsg}`);
      handleDinoLevelResult(p, res.dino_level_result);
    } catch (err) {
      showToast(err.message);
    }
  }

  $("bubbleRehabModeSelect")?.addEventListener("change", async (e) => {
    const mode = e.target.value || "free";
    state.bubbleRehabMode = mode;
    state.playroomRenderer?.setRehabMode(mode);
    try {
      const res = await api("/api/patient/bubble-mode", {
        method: "POST",
        body: JSON.stringify({ mode }),
      });
      state.dashboard = res.dashboard;
      const mMeta = (res.dashboard?.catalogs?.bubble_rehab_modes || []).find((m) => m.id === mode);
      showToast(`🫧 已更新泡泡引導方向：${mMeta?.name || mode}（安全復健角度，不增加運動強度）`);
    } catch (err) {
      showToast(err.message);
    }
  });

  async function interactPartner(action, foodId = null, quickBuy = false, targetDinoId = null) {
    try {
      const res = await api("/api/patient/partner/interact", {
        method: "POST",
        body: JSON.stringify({
          action,
          food_id: foodId,
          quick_buy: quickBuy,
          dino_id: targetDinoId,
        }),
      });
      state.dashboard = res.dashboard;
      syncIslandState(res.dashboard);
      renderPatientDashboard(res.dashboard);
      const p = res.dashboard.partner;
      $("partnerBubble").textContent = res.reply;
      const mood = action === "feed" ? "eating" : "happy";
      refreshSidePartnerArt(mood);

      let delayMs = 0;
      if (action === "feed") {
        const foodObj = (res.dashboard.catalogs?.foods || []).find((f) => f.id === foodId);
        const isFav = foodObj?.name === p.fav_food;
        const isDisliked = foodObj?.name === p.disliked_food;
        setTimeout(() => window.dinoVoice.playEatSound(), 360);
        delayMs = 960;
        if (state.islandRenderer) {
          state.islandRenderer.triggerEating(foodId, res.reply);
        }
        if (state.activePatientTab === "restaurant") {
          ensureRestaurantRenderer();
          renderRestaurantModal();
          $("restaurantBubble").textContent = `把 ${foodObj?.name || "點心"} 端給 ${p.name} 品嚐中...`;
          state.restaurantRenderer?.triggerServe(foodId, isFav, isDisliked);
          setTimeout(() => {
            $("restaurantBubble").textContent = res.reply;
          }, 920);
        }
      } else if (action === "pet") {
        window.dinoVoice.playPetSound();
        delayMs = 420;
        if (state.islandRenderer) {
          state.islandRenderer.triggerReaction("💖 " + res.reply, 170);
        }
        if (state.activePatientTab === "playroom") {
          ensurePlayroomRenderer();
          renderPlayroomModal();
          $("playroomBubble").textContent = res.reply;
          state.playroomRenderer?.triggerPet();
        }
      } else if (state.activePatientTab === "bedroom") {
        $("bedroomBubble").textContent = `${p.name}：「${res.reply}」`;
      } else if (state.islandRenderer) {
        state.islandRenderer.triggerReaction(res.reply, 170);
      }

      if (delayMs > 0) {
        setTimeout(() => window.dinoVoice.playDinoVoice(p, p.personality, res.reaction_type, res.reply), delayMs);
      } else {
        window.dinoVoice.playDinoVoice(p, p.personality, res.reaction_type, res.reply);
      }
      if (res.affection_gain > 0) {
        const dxpMsg = res.dino_level_result?.dino_xp_gain ? `・恐龍+${res.dino_level_result.dino_xp_gain}EXP` : "";
        showToast(`親密度 +${res.affection_gain}${dxpMsg}！`);
      }
      handleDinoLevelResult(p, res.dino_level_result);
    } catch (err) {
      showToast(err.message);
    }
  }

  $("islandOnlyPartnerToggle")?.addEventListener("click", () => {
    window.dinoVoice.playClick();
    state.showAllOwned = !state.showAllOwned;
    $("islandOnlyPartnerToggle").textContent = state.showAllOwned ? "只看主夥伴" : "顯示全部已擁有";
    syncIslandState(state.dashboard);
  });
  $("islandZoomInBtn")?.addEventListener("click", () => {
    window.dinoVoice.playClick();
    if (!state.islandRenderer) return;
    const z = state.islandRenderer.setZoom(state.islandRenderer.zoomScale * 1.25);
    showToast(`🔍 熱帶恐龍島已放大至 ${z.toFixed(1)}x（可拖曳移動畫面）`);
  });
  $("islandZoomOutBtn")?.addEventListener("click", () => {
    window.dinoVoice.playClick();
    if (!state.islandRenderer) return;
    const z = state.islandRenderer.setZoom(state.islandRenderer.zoomScale / 1.25);
    showToast(z <= 1.01 ? "🏝️ 已恢復完整熱帶恐龍島全景" : `🔍 縮放比例 ${z.toFixed(1)}x`);
  });
  $("islandZoomResetBtn")?.addEventListener("click", () => {
    window.dinoVoice.playClick();
    state.islandRenderer?.resetView();
    showToast("🔄 已重設為熱帶恐龍島全景視角！");
  });
  $("playroomPetBtn")?.addEventListener("click", () => interactPartner("pet"));

  $("partnerPetBtn").addEventListener("click", () => interactPartner("pet"));
  $("partnerGreetBtn").addEventListener("click", () => interactPartner("greet"));
  $("sidePlayVoiceBtn").addEventListener("click", () => {
    if (!state.dashboard?.partner) return;
    const p = state.dashboard.partner;
    const line = window.dinoVoice.playDinoVoice(p, p.personality, "daily_greeting");
    $("sidePartnerQuote").textContent = `「${line}」`;
  });
  $("partnerSwitchBtn").addEventListener("click", () => {
    window.dinoVoice.playClick();
    switchPatientTab("dex");
    $("dexFilterOwned").value = "owned";
    renderDexTab(state.dashboard);
    showToast("請點選已收集的恐龍即可設為夥伴！");
  });

  function renderPersTester(dash) {
    if (!dash || !$("persTesterBody")) return;
    const activePartner = dash.partner;
    if (!activePartner) {
      $("persTesterBody").innerHTML = `<div class="card-subtle" style="grid-column:1/-1;">請先選擇一位恐龍夥伴即可查看個性與語音互動！</div>`;
      return;
    }
    const pers = activePartner.personality || dash.catalogs.personalities[activePartner.personality_id];
    const previewDino = { ...activePartner, personality: pers };
    const box = $("persTesterBody");
    box.innerHTML = `
      <div style="text-align:center;">
        <div style="margin-bottom:6px;">
          <span class="pill pill-ok">🐾 目前夥伴：${escapeHtml(activePartner.name)}（${escapeHtml(activePartner.species_name)}）</span>
        </div>
        <div id="persTesterStage">${window.PokemonDinoArt.renderDinoSVG(previewDino, { size: 155, mood: pers.expressions?.happy, dinoLevel: activePartner.dino_level || 1 })}</div>
        <div class="row-flex" style="justify-content:center; margin-top:6px;">
          <button type="button" class="btn btn-sm pers-expr-btn" data-expr="happy">😊 開心</button>
          <button type="button" class="btn btn-sm pers-expr-btn" data-expr="angry">😠 生氣</button>
          <button type="button" class="btn btn-sm pers-expr-btn" data-expr="shy">😳 害羞</button>
          <button type="button" class="btn btn-sm pers-expr-btn" data-expr="sad">😢 難過</button>
        </div>
      </div>
      <div>
        <div class="row-flex" style="margin-bottom:6px;">
          <strong>#${pers.order || 1} ${escapeHtml(pers.name)}</strong>
          <span class="pill pill-info">${escapeHtml(pers.category || pers.tag)}</span>
          <span class="pill">${escapeHtml(pers.voice.style)}</span>
        </div>
        <p style="margin:0 0 6px; font-size:0.86rem;">${escapeHtml(pers.desc)}</p>
        <div style="font-size:0.82rem; color:var(--muted); margin-bottom:8px;">
          說話習慣：${escapeHtml(pers.speech_style || "")} ｜ 行為特徵：${escapeHtml(pers.behavior_trait || "")}
        </div>
        <div id="persTesterQuote" class="speech-bubble" style="margin-bottom:8px; font-size:0.88rem;">「${escapeHtml(pers.lines.first_meet)}」</div>
        <div class="row-flex">
          <button type="button" class="btn btn-sm btn-primary pers-act-btn" data-key="click_interact" data-expr="shy">🤍 摸摸看</button>
          <button type="button" class="btn btn-sm btn-accent pers-act-btn" data-key="feed_react" data-expr="happy">🍎 模擬餵食</button>
          <button type="button" class="btn btn-sm btn-info pers-act-btn" data-key="toy_react" data-expr="happy">🎮 模擬玩耍</button>
          <button type="button" class="btn btn-sm pers-act-btn" data-key="sleep_react" data-expr="sad">💤 模擬睡覺</button>
        </div>
      </div>
    `;
    box.querySelectorAll(".pers-expr-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const moodKey = pers.expressions?.[b.dataset.expr] || "happy";
        $("persTesterStage").innerHTML = window.PokemonDinoArt.renderDinoSVG(previewDino, {
          size: 155,
          mood: moodKey,
          animClass: b.dataset.expr === "happy" ? "dino-anim-cheer" : "dino-anim-idle",
          dinoLevel: activePartner.dino_level || 1,
        });
      });
    });
    box.querySelectorAll(".pers-act-btn").forEach((b) => {
      b.addEventListener("click", () => {
        let text = "";
        if (b.dataset.key === "toy_react") {
          text = "快把玩具丟出來吧，我想追著飛盤跟彩虹球大玩一場！";
        } else {
          const raw = pers.lines?.[b.dataset.key] || pers.lines.first_meet;
          text = raw.replace("{toy}", "奇幻泡泡機").replace("{food}", activePartner.fav_food || "甜心草莓");
        }
        const isSleep = b.dataset.key === "sleep_react";
        const moodKey = isSleep ? "sleeping" : (pers.expressions?.[b.dataset.expr] || "happy");
        $("persTesterStage").innerHTML = window.PokemonDinoArt.renderDinoSVG(previewDino, {
          size: 155,
          mood: moodKey,
          view: isSleep ? "sleeping" : "standing",
          animClass: isSleep ? "" : b.dataset.expr === "happy" ? "dino-anim-cheer" : "dino-anim-idle",
          dinoLevel: activePartner.dino_level || 1,
        });
        $("persTesterQuote").textContent = `「${text}」`;
        window.dinoVoice.playDinoVoice(previewDino, pers, b.dataset.key, text);
      });
    });
  }

  // Tab 3: 恐龍圖鑑 (30 Dinosaurs + 40 Personalities Explorer)
  function renderDexTab(dash) {
    renderPersTester(dash);
    const ownedCount = dash.collection.owned_count;
    const totalCount = dash.collection.total_count;
    const pct = Math.round((ownedCount / totalCount) * 100);
    $("dexProgressLabel").textContent = `${ownedCount} / ${totalCount} (${pct}%)`;
    $("dexProgressFill").style.width = `${pct}%`;

    const fOwned = $("dexFilterOwned").value;
    const fRarity = $("dexFilterRarity").value;
    const fSpecies = $("dexFilterSpecies")?.value || "";
    const search = $("dexSearchInput").value.trim().toLowerCase();

    const grid = $("dexGrid");
    grid.innerHTML = "";
    const ownedMap = dash.collection.owned_map;
    const personalities = dash.catalogs.personalities;

    const filtered = dash.catalogs.dinos.filter((d) => {
      const isOwned = Boolean(ownedMap[d.id]);
      if (fOwned === "owned" && !isOwned) return false;
      if (fOwned === "locked" && isOwned) return false;
      if (fRarity && d.rarity !== fRarity) return false;
      if (fSpecies && d.species_name !== fSpecies) return false;
      const effPersId = ownedMap[d.id]?.personality_id || d.personality_id;
      if (search && !`${d.name} ${d.species_name} ${personalities[effPersId]?.name || ""}`.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="card-subtle" style="grid-column:1/-1;">沒有符合篩選條件的恐龍</div>`;
      return;
    }

    filtered.forEach((d) => {
      const isOwned = Boolean(ownedMap[d.id]);
      const ownedInfo = ownedMap[d.id] || {};
      const effPersId = ownedInfo.personality_id || d.personality_id;
      const pers = personalities[effPersId] || personalities[d.personality_id];
      const isActive = dash.partner.id === d.id;
      const svgHtml = window.PokemonDinoArt.renderDinoSVG(
        { ...d, personality: pers },
        {
          size: 138,
          silhouette: !isOwned,
          animClass: isOwned ? "dino-anim-idle" : "",
          dinoLevel: ownedInfo.dino_level || 1,
        }
      );
      const lvlTag = isOwned
        ? `<span class="pill pill-xp" style="font-size:0.75rem;">Lv.${ownedInfo.dino_level || 1} ${escapeHtml(ownedInfo.dino_stage || "🐣 幼年期")}</span>`
        : "";
      const card = document.createElement("div");
      card.className = `dex-card ${isOwned ? "" : "locked"} ${isActive ? "active-partner" : ""}`;
      card.innerHTML = `
        <div class="between" style="width:100%;">
          <span class="pill">#${String(d.dex_number).padStart(3, "0")}</span>
          <span class="pill rarity-${d.rarity}">${RARITY_LABELS[d.rarity]}</span>
        </div>
        <div>${svgHtml}</div>
        <strong style="font-size:0.96rem;">${isOwned ? escapeHtml(d.name) : `神秘${escapeHtml(d.species_name)}`}</strong>
        <div class="row-flex" style="justify-content:center; gap:5px;">
          ${lvlTag}
          <span class="pill" style="font-size:0.76rem;">${escapeHtml(d.species_name)}</span>
          <span class="pill" style="font-size:0.76rem;">${isOwned ? escapeHtml(pers.name) : "未知個性"}</span>
        </div>
        ${isActive ? '<span class="pill pill-ok">✨ 陪伴中</span>' : ""}
      `;
      card.addEventListener("click", () => {
        window.dinoVoice.playClick();
        if (!isOwned) {
          showToast("尚未收集此恐龍！透過每日神秘任務與恐龍蛋孵化來遇見牠吧！");
          return;
        }
        openDinoDetailModal(d, pers, ownedMap[d.id]);
      });
      grid.appendChild(card);
    });
  }

  ["dexFilterOwned", "dexFilterRarity", "dexFilterSpecies"].forEach((id) => {
    $(id)?.addEventListener("change", () => state.dashboard && renderDexTab(state.dashboard));
  });
  $("dexSearchInput").addEventListener("input", () => state.dashboard && renderDexTab(state.dashboard));

  function renderDinoDetailArt(viewMode = "both") {
    if (!detailDinoObj) return;
    state.detailViewMode = viewMode;
    const btnIds = ["ddViewFrontBtn", "ddViewSideBtn", "ddViewBothBtn"];
    const setActiveViewBtn = (activeId) => {
      btnIds.forEach((bid) => $(bid)?.classList.remove("btn-info"));
      $(activeId)?.classList.add("btn-info");
    };

    const opts = { dinoLevel: detailOwnedObj?.dino_level || 1 };
    if (detailDinoObj.assets && viewMode === "both") {
      $("ddArt").innerHTML = `
        <div style="text-align:center;">
          <div style="font-size:0.78rem; font-weight:800; color:var(--muted); margin-bottom:2px;">🐾 活動站姿 (Standing)</div>
          ${window.PokemonDinoArt.renderDinoSVG(detailDinoObj, { ...opts, size: 155, view: "standing" })}
        </div>
        <div style="text-align:center;">
          <div style="font-size:0.78rem; font-weight:800; color:var(--muted); margin-bottom:2px;">😴 休息睡姿 (Sleeping)</div>
          ${window.PokemonDinoArt.renderDinoSVG(detailDinoObj, { ...opts, size: 155, view: "sleeping" })}
        </div>
      `;
    } else {
      $("ddArt").innerHTML = window.PokemonDinoArt.renderDinoSVG(detailDinoObj, {
        ...opts,
        size: 195,
        view: viewMode === "sleeping" || viewMode === "side" ? "sleeping" : "standing",
      });
    }
    const activeId = viewMode === "front" || viewMode === "standing" ? "ddViewFrontBtn" : viewMode === "side" || viewMode === "sleeping" ? "ddViewSideBtn" : "ddViewBothBtn";
    setActiveViewBtn(activeId);
  }

  $("ddViewFrontBtn")?.addEventListener("click", () => { window.dinoVoice.playClick(); renderDinoDetailArt("standing"); });
  $("ddViewSideBtn")?.addEventListener("click", () => { window.dinoVoice.playClick(); renderDinoDetailArt("sleeping"); });
  $("ddViewBothBtn")?.addEventListener("click", () => { window.dinoVoice.playClick(); renderDinoDetailArt("both"); });

  function openDinoDetailModal(dino, pers, ownedInfo) {
    state.detailDinoId = dino.id;
    detailDinoObj = { ...dino, personality: pers };
    detailOwnedObj = ownedInfo;
    $("ddTitle").textContent = `#${String(dino.dex_number).padStart(3, "0")} ${dino.name}`;
    $("ddViewSwitchRow")?.classList.toggle("hidden", !dino.assets);
    renderDinoDetailArt(dino.assets ? "both" : "standing");
    $("ddBadges").innerHTML = `
      <span class="pill pill-xp">Lv.${ownedInfo.dino_level || 1} ${escapeHtml(ownedInfo.dino_stage || "🐣 幼年期")}</span>
      <span class="pill">${escapeHtml(dino.species_name)}</span>
      <span class="pill rarity-${dino.rarity}">${RARITY_LABELS[dino.rarity]}</span>
      <span class="pill pill-info">${escapeHtml(pers.name)}（${escapeHtml(pers.tag)}）</span>
      <span class="pill pill-coin">💖 親密度 ${ownedInfo.affection}</span>
    `;
    $("ddInfo").innerHTML = `
      <div><strong>背景故事：</strong>${escapeHtml(dino.backstory)}</div>
      <div style="margin-top:6px;">⭐ 個別成長：<strong>Lv.${ownedInfo.dino_level || 1}</strong>（${ownedInfo.dino_level_progress || 0}/${ownedInfo.dino_level_req || 30} EXP）</div>
      <div style="margin-top:6px;">❤️ 最愛食物：<strong>${escapeHtml(dino.fav_food)}</strong> ｜ 😖 討厭食物：<strong>${escapeHtml(dino.disliked_food)}</strong> ｜ 🧸 喜歡玩具：<strong>${escapeHtml(dino.fav_toy || "彈力彩虹球")}</strong></div>
      <div style="margin-top:4px;">⚡ 活力 <strong>${ownedInfo.vitality ?? 85}</strong> ｜ 💚 健康 <strong>${ownedInfo.health ?? 90}</strong> ｜ 😊 心情 <strong>${ownedInfo.mood ?? 85}</strong> ｜ 狀態：<strong>${escapeHtml(ownedInfo.care_label || "精神飽滿")}</strong></div>
      <div style="margin-top:4px; font-size:0.86rem; color:var(--muted);">收集日期：${escapeHtml(ownedInfo.collected_at)}</div>
    `;
    $("ddVoiceStyleNote").textContent = `聲線特色：${pers.voice.style}`;

    const voiceList = $("ddVoiceList");
    voiceList.innerHTML = "";
    VOICE_TRIGGER_LABELS.forEach(([key, label]) => {
      const rawLine = pers.lines[key];
      if (!rawLine) return;
      const line = rawLine.replace("{toy}", dino.fav_toy || "彈力彩虹球").replace("{food}", dino.fav_food || "陽光蘋果");
      const row = document.createElement("div");
      row.className = "between card-subtle";
      row.style.padding = "8px 12px";
      row.innerHTML = `
        <div style="flex:1; padding-right:8px;">
          <span class="pill" style="font-size:0.76rem; margin-bottom:2px;">${label}</span>
          <div style="font-size:0.88rem;">${escapeHtml(line)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-info">🔊 播放</button>
      `;
      row.querySelector("button").addEventListener("click", () => {
        window.dinoVoice.playDinoVoice(dino, pers, key, line);
      });
      voiceList.appendChild(row);
    });

    const isCurrent = state.dashboard?.partner?.id === dino.id;
    $("ddSetPartnerBtn").disabled = isCurrent;
    $("ddSetPartnerBtn").textContent = isCurrent ? "✨ 目前已是陪伴夥伴" : "🦕 設為目前陪伴夥伴";
    $("dinoDetailModalBackdrop").classList.remove("hidden");
  }

  $("closeDinoDetailBtn").addEventListener("click", () => {
    $("dinoDetailModalBackdrop").classList.add("hidden");
  });
  $("ddSetPartnerBtn").addEventListener("click", async () => {
    try {
      const res = await api("/api/patient/partner/select", {
        method: "POST",
        body: JSON.stringify({ dino_id: state.detailDinoId }),
      });
      $("dinoDetailModalBackdrop").classList.add("hidden");
      state.dashboard = res.dashboard;
      syncIslandState(res.dashboard);
      renderPatientDashboard(res.dashboard);
      const p = res.dashboard.partner;
      window.dinoVoice.playDinoVoice(p, p.personality, "first_meet");
      showToast(`已切換陪伴夥伴為「${p.name}」！快去恐龍島看看牠吧！`);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Tab 4: 每日神秘任務
  function renderMysteryTab(dash) {
    const mys = dash.mystery;
    const m = mys.mission;
    const eggMeta = dash.catalogs.egg_types[m.reward_egg];
    $("mysteryTitle").textContent = m.title;
    $("mysteryDateBadge").textContent = `今日限定：${mys.mission_date}`;
    $("mysterySceneContainer").innerHTML = window.PokemonDinoArt.renderMysterySceneSVG(m.scene);
    $("mysteryStory").textContent = m.story;
    $("mysteryGoalText").textContent = m.goal_text;

    const pct = Math.min(100, Math.round((mys.progress / mys.effective_required) * 100));
    $("mysteryProgressLabel").textContent = `${mys.progress} / ${mys.effective_required} 項復健任務`;
    $("mysteryProgressFill").style.width = `${pct}%`;

    const p = dash.partner;
    $("mysteryPartnerMiniArt").innerHTML = window.PokemonDinoArt.renderDinoSVG(p, { size: 92 });
    $("mysteryPartnerName").textContent = `${p.name}（${p.personality.name}）`;
    $("mysteryPartnerLine").textContent = mys.claimed ? p.personality.lines.mystery_complete : p.personality.lines.special_event;

    $("mysteryRewardBox").innerHTML = `
      <div class="row-flex">
        <span class="pill pill-xp">+${m.reward_xp} XP</span>
        <span class="pill pill-coin">+${m.reward_coins} 恐龍幣</span>
        <span class="pill rarity-${eggMeta.id}">🥚 ${escapeHtml(eggMeta.name)}</span>
      </div>
    `;

    const btn = $("claimMysteryBtn");
    if (mys.claimed) {
      btn.disabled = true;
      btn.textContent = "✅ 今日神秘獎勵已領取";
    } else if (mys.can_claim) {
      btn.disabled = false;
      btn.textContent = "🎁 領取神秘任務獎勵！";
    } else {
      btn.disabled = true;
      btn.textContent = "🔒 請先完成今日復健任務再來領取";
    }
  }

  $("claimMysteryBtn").addEventListener("click", async () => {
    try {
      const res = await api("/api/patient/mystery/claim", { method: "POST", body: JSON.stringify({}) });
      window.dinoVoice.playMysterySuccess();
      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
      const p = res.dashboard.partner;
      window.dinoVoice.playDinoVoice(p, p.personality, "mystery_complete");
      showToast(`🎉 神秘任務完成！獲得 +${res.mission.reward_xp} XP、+${res.mission.reward_coins} 幣與「${res.egg_meta.name}」！`);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Tab 5: 恐龍蛋孵化
  function renderEggsTab(dash) {
    ensureEggsRenderer();
    state.eggsRenderer?.setEggs((dash.eggs || []).filter((e) => !e.hatched));
    const grid = $("eggsGrid");
    grid.innerHTML = "";
    if (dash.eggs.length === 0) {
      grid.innerHTML = `<div class="card-subtle" style="grid-column:1/-1;">目前孵蛋箱空空的，快去完成今日神秘任務獲得特殊恐龍蛋吧！</div>`;
      return;
    }

    dash.eggs.forEach((egg) => {
      const meta = egg.meta;
      const pct = Math.min(100, Math.round((egg.incubation_progress / egg.steps_required) * 100));
      const card = document.createElement("div");
      card.className = `egg-card ${egg.ready ? "ready" : ""}`;

      if (egg.hatched && egg.hatched_dino) {
        const hd = egg.hatched_dino;
        const pers = dash.catalogs.personalities[hd.personality_id];
        card.innerHTML = `
          <span class="pill rarity-${meta.id}">${escapeHtml(meta.name)}・已孵化</span>
          ${window.PokemonDinoArt.renderDinoSVG({ ...hd, personality: pers }, { size: 125 })}
          <strong>${escapeHtml(hd.name)}</strong>
          <div style="font-size:0.84rem; color:var(--muted);">來源：${escapeHtml(egg.source)}</div>
        `;
      } else {
        card.innerHTML = `
          <div class="between" style="width:100%;">
            <span class="pill rarity-${meta.id}">${escapeHtml(meta.rarity_label)}</span>
            <span class="pill">${egg.incubation_progress} / ${egg.steps_required} 階段</span>
          </div>
          ${window.PokemonDinoArt.renderEggSVG(egg.egg_type, { size: 126 })}
          <strong style="font-size:1.05rem;">${escapeHtml(meta.name)}</strong>
          <div style="font-size:0.84rem; color:var(--muted);">${escapeHtml(meta.desc)}</div>
          <div class="progress-track" style="height:10px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
          <div style="font-size:0.8rem; color:var(--muted);">取得來源：${escapeHtml(egg.source)}</div>
          <button type="button" class="btn ${egg.ready ? "btn-accent" : ""}" style="width:100%;" ${egg.ready ? "" : "disabled"}>
            ${egg.ready ? "✨ 立即孵化恐龍蛋！" : "每日完成復健即可推進孵化"}
          </button>
        `;
        if (egg.ready) {
          card.querySelector("button").addEventListener("click", () => startEggHatchCeremony(egg));
        }
      }
      grid.appendChild(card);
    });
  }

  async function startEggHatchCeremony(egg) {
    const modal = $("hatchModalBackdrop");
    const vis = $("hatchVisualArea");
    const info = $("hatchInfoArea");
    const closeBtn = $("closeHatchModalBtn");

    $("hatchTitle").textContent = `✨ ${egg.meta.name} 正在共鳴...`;
    vis.innerHTML = window.PokemonDinoArt.renderEggSVG(egg.egg_type, { cracked: true, size: 165 });
    info.innerHTML = `<p style="color:var(--muted);">蛋殼出現裂紋了！</p>`;
    closeBtn.classList.add("hidden");
    modal.classList.remove("hidden");
    window.dinoVoice.playEggCrack();

    try {
      const [res] = await Promise.all([
        api("/api/patient/eggs/hatch", { method: "POST", body: JSON.stringify({ egg_id: egg.id }) }),
        new Promise((r) => setTimeout(r, 1100)),
      ]);

      window.dinoVoice.playHatchFanfare();
      const d = res.dino;
      const pers = res.personality;
      $("hatchTitle").textContent = res.is_new ? "🎉 新恐龍誕生！已自動加入恐龍圖鑑！" : "🎉 熟悉的夥伴再次來訪！親密度提升！";
      vis.innerHTML = window.PokemonDinoArt.renderDinoSVG({ ...d, personality: pers }, { size: 195, mood: "cheering" });
      info.innerHTML = `
        <div class="row-flex" style="justify-content:center; margin-bottom:8px;">
          <span class="pill">#${String(d.dex_number).padStart(3, "0")}</span>
          <span class="pill rarity-${d.rarity}">${RARITY_LABELS[d.rarity]}</span>
          <span class="pill pill-info">${escapeHtml(pers.name)}</span>
        </div>
        <h3 style="margin:4px 0;">${escapeHtml(d.name)}（${escapeHtml(d.species_name)}）</h3>
        <p class="speech-bubble" style="margin:8px auto;">「${escapeHtml(pers.lines.first_meet)}」</p>
        <div style="font-size:0.9rem; color:var(--muted);">${escapeHtml(d.backstory)}</div>
      `;
      closeBtn.classList.remove("hidden");
      window.dinoVoice.playDinoVoice(d, pers, "first_meet");

      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
    } catch (err) {
      modal.classList.add("hidden");
      showToast(err.message);
    }
  }

  $("closeHatchModalBtn").addEventListener("click", () => $("hatchModalBackdrop").classList.add("hidden"));

  // Tab 6: 成就與收藏
  function renderAchievementsTab(dash) {
    $("statStreak").textContent = `${dash.stats.streak_days} 天`;
    $("statWeeklyDays").textContent = `${dash.stats.weekly_active_days} / 7 天`;
    $("statTotalCompleted").textContent = String(dash.stats.total_completed);
    $("statAdventure").textContent = `${dash.stats.mystery_completed_count} 次探索 / ${dash.stats.eggs_hatched_count} 顆蛋`;

    $("weekStrip").innerHTML = dash.stats.week_days
      .map((d) => `<div class="week-day ${d.active ? "active" : ""}"><div>${escapeHtml(d.label)}</div><div>${d.active ? "✅" : "○"}</div></div>`)
      .join("");

    const myBadges = new Set(dash.player.badges);
    $("badgeGrid").innerHTML = dash.catalogs.badges
      .map((b) => {
        const has = myBadges.has(b.id);
        return `
          <div class="badge-card ${has ? "unlocked" : ""}">
            <div style="font-size:1.8rem;">${has ? "🏅" : "🔒"}</div>
            <div style="font-weight:800; margin:4px 0;">${escapeHtml(b.name)}</div>
            <div style="font-size:0.84rem; color:var(--muted);">${escapeHtml(b.desc)}</div>
          </div>`;
      })
      .join("");

    const histBody = $("patientHistoryBody");
    histBody.innerHTML = "";
    if (dash.history.length === 0) {
      histBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--muted);">尚無運動紀錄</td></tr>`;
    } else {
      const statusMap = { completed: "全部完成", partial: "部分完成", missed: "未完成" };
      dash.history.forEach((h) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${escapeHtml(h.report_date)}</td>
          <td><strong>${escapeHtml(h.exercise_name)}</strong></td>
          <td><span class="pill ${h.status === "completed" ? "pill-ok" : h.status === "partial" ? "pill-warn" : ""}">${statusMap[h.status]}</span></td>
          <td>${h.actual_sets} / ${h.sets} 組</td>
          <td>${h.pain_level} 分 ${h.video_url ? "🎥" : ""}</td>
        `;
        histBody.appendChild(tr);
      });
    }

    $("reminderTimeInput").value = dash.reminders.time || "19:30";
    $("reminderEnabledInput").checked = dash.reminders.enabled;
    $("reminderPausedInput").checked = dash.reminders.paused;
    updateBrowserNotifStatusUI();
  }

  function updateBrowserNotifStatusUI() {
    const el = $("browserNotifStatus");
    if (!el) return;
    if (!("Notification" in window)) {
      el.textContent = "目前瀏覽器不支援桌面/網頁通知，請使用右方「加入手機日曆鬧鐘 (.ics)」。";
      return;
    }
    if (Notification.permission === "granted") {
      el.textContent = "✅ 已授權瀏覽器通知（開著網頁或縮在背景時，到達時間會自動彈出提醒通知）。";
    } else if (Notification.permission === "denied") {
      el.textContent = "⚠️ 瀏覽器通知已被封鎖，建議改點「加入手機日曆鬧鐘 (.ics)」讓手機關掉網頁也準時響鈴！";
    } else {
      el.textContent = "提示：網站關閉後瀏覽器無法背景叫醒，建議開啟瀏覽器通知或加入手機日曆鬧鐘 (.ics)！";
    }
  }

  function evaluateReminderState(dash, fromTick = false) {
    if (!dash?.reminders || state.user?.role !== "patient") return;
    const rem = dash.reminders;
    const now = new Date();
    const curHM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const shouldRemind =
      rem.enabled && !rem.paused && !state.reminderDismissed && dash.today_progress_pct < 100 && dash.tasks.length > 0 && curHM >= rem.time;
    $("patientReminderBanner").classList.toggle("hidden", !shouldRemind);
    if (!shouldRemind) return;

    const msg = `⏰ 溫和提醒（${rem.time}）：${dash.partner.name} 等著陪你做今天的復健喔！`;
    $("reminderBannerText").textContent = msg;

    const fireKey = `dw4_notif_${state.user.id || "p"}_${dash.today}_${rem.time}`;
    const alreadyNotified = state.reminderNotifiedKey === fireKey || localStorage.getItem(fireKey) === "1";
    if (!alreadyNotified) {
      state.reminderNotifiedKey = fireKey;
      localStorage.setItem(fireKey, "1");
      if (fromTick) {
        window.dinoVoice.playCheck();
        showToast(msg);
      }
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("🦖 DINOWORLD 每日復健提醒", {
            body: `${dash.partner.name} 在恐龍島等你一起完成今天的復健任務！`,
            icon: dash.partner?.assets?.front || undefined,
          });
        } catch (_) {
          // Notification construction may fail inside restricted contexts
        }
      }
    }
  }

  function startReminderLoop() {
    if (state.reminderLoopId) return;
    state.reminderLoopId = setInterval(() => {
      if (state.dashboard && state.user?.role === "patient") {
        evaluateReminderState(state.dashboard, true);
      }
    }, 15000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && state.dashboard && state.user?.role === "patient") {
        evaluateReminderState(state.dashboard, true);
      }
    });
  }

  function downloadReminderIcs(hmStr, partnerName) {
    const [hh, mm] = (hmStr || "19:30").split(":").map((v) => Number(v) || 0);
    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date();
    const dtStart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}T${pad(hh)}${pad(mm)}00`;
    const endDt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm + 15, 0);
    const dtEnd = `${endDt.getFullYear()}${pad(endDt.getMonth() + 1)}${pad(endDt.getDate())}T${pad(endDt.getHours())}${pad(endDt.getMinutes())}00`;
    const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//DINOWORLD//Rehab Reminder//ZH-TW",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:dinoworld-rehab-${Date.now()}@dinoworld`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `RRULE:FREQ=DAILY`,
      `SUMMARY:🦖 DINOWORLD 每日復健時間（${partnerName || "恐龍夥伴"}等著你）`,
      `DESCRIPTION:打開 DINOWORLD 恐龍復健島完成今日小任務，陪伴恐龍成長！`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:🦖 恐龍夥伴溫和提醒：該做今天的居家復健囉！",
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dinoworld-rehab-reminder.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  $("dismissReminderBtn").addEventListener("click", () => {
    state.reminderDismissed = true;
    $("patientReminderBanner").classList.add("hidden");
  });

  $("enableBrowserNotifBtn")?.addEventListener("click", async () => {
    if (!("Notification" in window)) {
      updateBrowserNotifStatusUI();
      showToast("此瀏覽器不支援網頁推播通知，請改點「加入手機日曆鬧鐘 (.ics)」。");
      return;
    }
    const perm = await Notification.requestPermission();
    updateBrowserNotifStatusUI();
    if (perm === "granted") {
      window.dinoVoice.playCheck();
      showToast("🔔 已開啟瀏覽器通知！到達設定時間就會提醒您！");
      try {
        new Notification("🦖 DINOWORLD 通知設定成功！", {
          body: `之後每天 ${$("reminderTimeInput").value || "19:30"} 都會提醒您帶恐龍做復健！`,
        });
      } catch (_) {}
    } else {
      showToast("未取得通知權限，可改用「加入手機日曆鬧鐘 (.ics)」設定離線響鈴！");
    }
  });

  $("downloadReminderIcsBtn")?.addEventListener("click", () => {
    const hm = $("reminderTimeInput").value || "19:30";
    const pname = state.dashboard?.partner?.name || "恐龍夥伴";
    downloadReminderIcs(hm, pname);
    window.dinoVoice.playCheck();
    showToast(`📅 已下載每日 ${hm} 日曆鬧鐘 (.ics)，打開即可讓手機關網頁也準時提醒！`);
  });

  $("reminderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      state.reminderDismissed = false;
      state.reminderNotifiedKey = null;
      const res = await api("/api/patient/reminders", {
        method: "PUT",
        body: JSON.stringify({
          time: $("reminderTimeInput").value,
          enabled: $("reminderEnabledInput").checked,
          paused: $("reminderPausedInput").checked,
        }),
      });
      window.dinoVoice.playCheck();
      state.dashboard = res.dashboard;
      renderPatientDashboard(res.dashboard);
      showToast("已儲存您的運動提醒設定！");
    } catch (err) {
      showToast(err.message);
    }
  });

  // ---- Guided Exercise Modal ----
  function stopExerciseTimer() {
    if (state.exTimerId) {
      clearInterval(state.exTimerId);
      state.exTimerId = null;
    }
    state.exRunning = false;
  }

  function openExerciseModal(task) {
    stopExerciseTimer();
    state.activeTask = task;
    state.exCompletedSets = 0;
    state.exSecondsLeft = task.dosage_value;

    const p = state.dashboard.partner;
    $("exModalTitle").textContent = task.exercise_name;
    const unitLabel = task.unit === "seconds" ? "秒" : "下";
    $("exModalDosage").textContent = `目標：每組 ${task.dosage_value} ${unitLabel} × 共 ${task.sets} 組`;
    $("exModalInst").textContent = `動作說明：${task.instructions}`;
    $("exModalNote").textContent = task.custom_notes ? `治療師叮嚀：${task.custom_notes}` : "";
    $("exDoneSetsPreview").textContent = `0 / ${task.sets} 組`;
    $("exPartnerArt").innerHTML = window.PokemonDinoArt.renderDinoSVG(p, { size: 170, mood: "cheering" });
    $("exCheerBubble").textContent = p.personality.lines.daily_greeting;

    if (task.unit === "seconds") {
      $("exTimerSection").classList.remove("hidden");
      $("exRepsSection").classList.add("hidden");
      $("exTimerReadout").textContent = `${state.exSecondsLeft} 秒`;
      $("exSetIndicator").textContent = `目前：第 1 / ${task.sets} 組`;
      $("exStartTimerBtn").textContent = "▶ 開始計時";
      $("exStartTimerBtn").disabled = false;
    } else {
      $("exTimerSection").classList.add("hidden");
      $("exRepsSection").classList.remove("hidden");
      $("exRepsReadout").textContent = `第 1 / ${task.sets} 組`;
      $("exRepsHint").textContent = `請完成 ${task.dosage_value} 下後點擊下方按鈕`;
      $("exCompleteSetBtn").disabled = false;
    }

    $("exerciseModalBackdrop").classList.remove("hidden");
    window.dinoVoice.playDinoVoice(p, p.personality, "rehab_complete", `一起開始${task.exercise_name}吧，加油！`);
  }

  $("closeExerciseModalBtn").addEventListener("click", () => {
    stopExerciseTimer();
    $("exerciseModalBackdrop").classList.add("hidden");
  });

  $("exStartTimerBtn").addEventListener("click", () => {
    const task = state.activeTask;
    const p = state.dashboard.partner;
    if (!task) return;
    if (state.exRunning) {
      stopExerciseTimer();
      $("exStartTimerBtn").textContent = "▶ 繼續計時";
      return;
    }
    if (state.exCompletedSets >= task.sets) return;

    state.exRunning = true;
    $("exStartTimerBtn").textContent = "⏸ 暫停計時";
    window.dinoVoice.playClick();

    state.exTimerId = setInterval(() => {
      state.exSecondsLeft--;
      $("exTimerReadout").textContent = `${Math.max(0, state.exSecondsLeft)} 秒`;
      if (state.exSecondsLeft > 0) {
        window.dinoVoice.playTick();
        if (state.exSecondsLeft % 5 === 0) {
          $("exCheerBubble").textContent = p.personality.lines.rehab_complete;
        }
      } else {
        stopExerciseTimer();
        state.exCompletedSets++;
        $("exDoneSetsPreview").textContent = `${state.exCompletedSets} / ${task.sets} 組`;
        window.dinoVoice.playSetComplete();
        if (state.exCompletedSets >= task.sets) {
          $("exCheerBubble").textContent = p.personality.lines.rehab_complete;
          $("exSetIndicator").textContent = `已完成全部 ${task.sets} 組！`;
          $("exStartTimerBtn").textContent = "🎉 已完成全部";
          $("exStartTimerBtn").disabled = true;
          window.dinoVoice.playDinoVoice(p, p.personality, "rehab_complete");
        } else {
          state.exSecondsLeft = task.dosage_value;
          $("exTimerReadout").textContent = `${state.exSecondsLeft} 秒`;
          $("exSetIndicator").textContent = `目前：第 ${state.exCompletedSets + 1} / ${task.sets} 組`;
          $("exStartTimerBtn").textContent = "▶ 開始下一組";
          $("exCheerBubble").textContent = `完成第 ${state.exCompletedSets} 組了！休息一下繼續！`;
        }
      }
    }, 1000);
  });

  $("exResetTimerBtn").addEventListener("click", () => {
    stopExerciseTimer();
    if (!state.activeTask) return;
    state.exSecondsLeft = state.activeTask.dosage_value;
    $("exTimerReadout").textContent = `${state.exSecondsLeft} 秒`;
    $("exStartTimerBtn").textContent = "▶ 開始計時";
    $("exStartTimerBtn").disabled = state.exCompletedSets >= state.activeTask.sets;
  });

  $("exCompleteSetBtn").addEventListener("click", () => {
    const task = state.activeTask;
    const p = state.dashboard.partner;
    if (!task || state.exCompletedSets >= task.sets) return;
    state.exCompletedSets++;
    $("exDoneSetsPreview").textContent = `${state.exCompletedSets} / ${task.sets} 組`;
    window.dinoVoice.playSetComplete();
    if (state.exCompletedSets >= task.sets) {
      $("exRepsReadout").textContent = `已完成 ${task.sets} / ${task.sets} 組`;
      $("exCompleteSetBtn").disabled = true;
      $("exCheerBubble").textContent = p.personality.lines.rehab_complete;
      window.dinoVoice.playDinoVoice(p, p.personality, "rehab_complete");
    } else {
      $("exRepsReadout").textContent = `第 ${state.exCompletedSets + 1} / ${task.sets} 組`;
      $("exCheerBubble").textContent = `完成第 ${state.exCompletedSets} 組！加油！`;
    }
  });

  $("exProceedReportBtn").addEventListener("click", () => {
    stopExerciseTimer();
    const task = state.activeTask;
    const done = state.exCompletedSets;
    $("exerciseModalBackdrop").classList.add("hidden");
    const status = done >= task.sets ? "completed" : done > 0 ? "partial" : "completed";
    const defaultSets = done > 0 ? done : task.sets;
    openReportModal(task, defaultSets, status);
  });

  // ---- Report & Video Upload Modal ----
  function openReportModal(task, defaultSets, defaultStatus) {
    state.activeTask = task;
    $("repTaskId").value = task.id;
    $("repModalTitle").textContent = `回報：${task.exercise_name}`;
    $("repSetsLabel").textContent = `實際完成組數（治療師設定上限：${task.sets} 組）`;
    $("repActualSets").max = task.sets;
    $("repActualSets").value = Math.min(task.sets, Math.max(0, defaultSets));
    document.querySelector(`input[name="repStatus"][value="${defaultStatus}"]`).checked = true;

    const existing = task.today_report;
    $("repPainLevel").value = existing ? existing.pain_level : 0;
    $("repPainDisplay").textContent = `${$("repPainLevel").value} 分`;
    $("repHasDifficulty").checked = existing ? Boolean(existing.has_difficulty) : false;
    $("repDifficultyNote").classList.toggle("hidden", !$("repHasDifficulty").checked);
    $("repDifficultyNote").value = existing ? existing.difficulty_note : "";
    $("repNotes").value = existing ? existing.notes : "";
    $("repVideoInput").value = "";
    $("repVideoStatus").textContent = existing?.video_url
      ? "先前已上傳影片（若未重選檔案將保留原影片）"
      : "支援 mp4 / mov / webm（50MB 以內）";
    $("reportModalBackdrop").classList.remove("hidden");
  }

  $("closeReportModalBtn").addEventListener("click", () => $("reportModalBackdrop").classList.add("hidden"));
  $("repPainLevel").addEventListener("input", () => {
    $("repPainDisplay").textContent = `${$("repPainLevel").value} 分`;
  });
  $("repHasDifficulty").addEventListener("change", () => {
    $("repDifficultyNote").classList.toggle("hidden", !$("repHasDifficulty").checked);
  });
  document.querySelectorAll('input[name="repStatus"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!state.activeTask) return;
      if (radio.value === "completed") $("repActualSets").value = state.activeTask.sets;
      if (radio.value === "missed") $("repActualSets").value = 0;
    });
  });

  $("reportForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("submitReportBtn");
    btn.disabled = true;
    btn.textContent = "處理與上傳中...";
    try {
      let videoUrl = "";
      const file = $("repVideoInput").files[0];
      if (file) {
        $("repVideoStatus").textContent = `正在上傳影片 (${(file.size / 1024 / 1024).toFixed(1)} MB)...`;
        const upRes = await fetch("/api/upload", {
          method: "POST",
          headers: {
            "X-User-Id": String(state.user.id),
            "X-Filename": encodeURIComponent(file.name),
            "Content-Type": file.type || "video/mp4",
          },
          body: file,
        });
        const upData = await upRes.json();
        if (!upRes.ok) throw new Error(upData.error || "影片上傳失敗");
        videoUrl = upData.video_url;
      }

      const status = document.querySelector('input[name="repStatus"]:checked').value;
      const res = await api("/api/patient/reports", {
        method: "POST",
        body: JSON.stringify({
          task_id: Number($("repTaskId").value),
          status,
          actual_sets: Number($("repActualSets").value),
          pain_level: Number($("repPainLevel").value),
          has_difficulty: $("repHasDifficulty").checked,
          difficulty_note: $("repDifficultyNote").value.trim(),
          notes: $("repNotes").value.trim(),
          video_url: videoUrl,
        }),
      });

      $("reportModalBackdrop").classList.add("hidden");
      state.dashboard = res.dashboard;
      syncIslandState(res.dashboard);
      renderPatientDashboard(res.dashboard);
      const p = res.dashboard.partner;

      if (res.leveled_up) {
        window.dinoVoice.playHatchFanfare();
        window.dinoVoice.playDinoVoice(p, p.personality, "level_up");
        showToast(`🎉 升級至 ${res.new_level.name}！+${res.xp_gain} XP、+${res.coins_gain} 恐龍幣！`);
      } else if (res.xp_gain > 0) {
        window.dinoVoice.playCheck();
        window.dinoVoice.playDinoVoice(p, p.personality, "rehab_complete");
        const extra = (res.bonus_messages || []).join(" ");
        showToast(`回報成功！+${res.xp_gain} XP、+${res.coins_gain} 恐龍幣！${extra}`);
      } else {
        window.dinoVoice.playCheck();
        showToast("已更新今日回報內容與影片！");
      }
      handleDinoLevelResult(p, res.dino_level_result);
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "送出回報領取獎勵";
    }
  });

  // ---- Therapist View ----
  function switchTherapistTab(tabName) {
    document.querySelectorAll("[data-ttab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.ttab === tabName);
    });
    ["patients", "assign", "templates", "reports"].forEach((t) => {
      $(`ttab-${t}`).classList.toggle("hidden", t !== tabName);
    });
  }

  document.querySelectorAll("[data-ttab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.dinoVoice.playClick();
      switchTherapistTab(btn.dataset.ttab);
    });
  });

  async function jumpToPatientReports(patientId) {
    window.dinoVoice.playClick();
    $("reportFilterPatient").value = String(patientId);
    $("reportFilterDate").value = "";
    switchTherapistTab("reports");
    await loadTherapistOverview();
  }

  async function loadTherapistOverview() {
    const taskPid = $("filterTaskPatient").value || "";
    const repPid = $("reportFilterPatient").value || "";
    const repDate = $("reportFilterDate").value || "";
    const qs = new URLSearchParams();
    if (taskPid) qs.set("patient_id", taskPid);
    if (repPid) qs.set("report_patient_id", repPid);
    if (repDate) qs.set("report_date", repDate);

    const data = await api(`/api/therapist/overview?${qs.toString()}`);
    state.therapistData = data;
    renderTherapistOverview(data);
  }

  function renderTherapistOverview(data) {
    const pBody = $("therapistPatientsBody");
    pBody.innerHTML = "";
    if (data.patients.length === 0) {
      pBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:20px;">目前尚未建立屬於您的病人帳號，請點擊右上方「+ 新增病人」替病人建立登入代碼與密碼！</td></tr>`;
    }
    data.patients.forEach((p) => {
      const tr = document.createElement("tr");
      const alertBtnHtml =
        p.recent_alert_count > 0
          ? `<button type="button" class="btn btn-sm btn-danger view-patient-alert-btn">⚠️ ${p.recent_alert_count} 筆警示・查看回報 →</button>`
          : `<button type="button" class="btn btn-sm view-patient-alert-btn">正常・查看回報 →</button>`;
      tr.innerHTML = `
        <td><strong>${escapeHtml(p.patient_code)}</strong></td>
        <td>${escapeHtml(p.display_name)}</td>
        <td><code>${escapeHtml(p.password)}</code></td>
        <td>${escapeHtml(p.active_dino_name)}（圖鑑 ${p.dex_count}/${p.dex_total}）</td>
        <td>${p.streak_days} 天</td>
        <td>${p.active_tasks_count} 項</td>
        <td>${alertBtnHtml}</td>
      `;
      tr.querySelector(".view-patient-alert-btn").addEventListener("click", () => {
        // Ensure option exists before jumping
        if (!$("reportFilterPatient").querySelector(`option[value="${p.id}"]`)) {
          const opt = document.createElement("option");
          opt.value = String(p.id);
          opt.textContent = `${p.patient_code} - ${p.display_name}`;
          $("reportFilterPatient").appendChild(opt);
        }
        jumpToPatientReports(p.id);
      });
      pBody.appendChild(tr);
    });

    const prevAssignPid = $("assignPatientSelect").value;
    const prevTaskFilter = $("filterTaskPatient").value;
    const prevRepFilter = $("reportFilterPatient").value;

    const opts = data.patients
      .map((p) => `<option value="${p.id}">${escapeHtml(p.patient_code)} - ${escapeHtml(p.display_name)}</option>`)
      .join("");
    $("assignPatientSelect").innerHTML = opts || `<option value="">請先於「病人管理」新增病人</option>`;
    $("filterTaskPatient").innerHTML = `<option value="">全部病人</option>${opts}`;
    $("reportFilterPatient").innerHTML = `<option value="">全部病人</option>${opts}`;

    if (prevAssignPid) $("assignPatientSelect").value = prevAssignPid;
    if (prevTaskFilter) $("filterTaskPatient").value = prevTaskFilter;
    if (prevRepFilter) $("reportFilterPatient").value = prevRepFilter;

    if (!$("assignStartDate").value) $("assignStartDate").value = data.today;
    if (!$("assignEndDate").value) {
      const d = new Date(data.today);
      d.setDate(d.getDate() + 14);
      $("assignEndDate").value = d.toISOString().slice(0, 10);
    }

    const prevTpl = $("assignTemplateSelect").value;
    $("assignTemplateSelect").innerHTML = data.templates
      .map((t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`)
      .join("");
    if (prevTpl) $("assignTemplateSelect").value = prevTpl;

    const tplList = $("templateList");
    tplList.innerHTML = "";
    data.templates.forEach((t) => {
      const div = document.createElement("div");
      div.className = "card-subtle";
      div.style.marginBottom = "10px";
      div.innerHTML = `
        <div class="between">
          <strong>${escapeHtml(t.name)}</strong>
          <div class="row-flex">
            <button type="button" class="btn btn-sm edit-tpl-btn">編輯</button>
            <button type="button" class="btn btn-sm btn-danger del-tpl-btn">刪除</button>
          </div>
        </div>
        <div style="font-size:0.9rem; margin-top:4px;">${escapeHtml(t.instructions)}</div>
        ${t.precautions ? `<div style="font-size:0.85rem; color:#8c3b00; margin-top:4px;">⚠️ ${escapeHtml(t.precautions)}</div>` : ""}
      `;
      div.querySelector(".edit-tpl-btn").addEventListener("click", () => {
        $("editingTemplateId").value = t.id;
        $("tplName").value = t.name;
        $("tplInst").value = t.instructions;
        $("tplPrec").value = t.precautions;
        $("templateFormTitle").textContent = "編輯運動範本";
        $("cancelEditTemplateBtn").classList.remove("hidden");
      });
      div.querySelector(".del-tpl-btn").addEventListener("click", async () => {
        await api(`/api/therapist/templates/${t.id}`, { method: "DELETE" });
        showToast("已刪除運動範本");
        await loadTherapistOverview();
      });
      tplList.appendChild(div);
    });

    const tasksWrap = $("publishedTasksList");
    tasksWrap.innerHTML = "";
    if (data.tasks.length === 0) {
      tasksWrap.innerHTML = `<div class="card-subtle">目前沒有符合條件的任務</div>`;
    } else {
      data.tasks.forEach((t) => {
        const unitStr = t.unit === "seconds" ? "秒" : "下";
        const div = document.createElement("div");
        div.className = "card-subtle";
        div.style.marginBottom = "10px";
        div.innerHTML = `
          <div class="between">
            <div>
              <span class="pill pill-info">${escapeHtml(t.patient_code)} ${escapeHtml(t.patient_name)}</span>
              <strong style="margin-left:6px;">${escapeHtml(t.exercise_name)}</strong>
              ${t.is_custom ? '<span class="pill">自訂</span>' : ""}
            </div>
            <button type="button" class="btn btn-sm btn-danger del-task-btn">刪除</button>
          </div>
          <div style="margin-top:6px; font-weight:700; color:#7c3504;">
            劑量：每組 ${t.dosage_value} ${unitStr} × ${t.sets} 組（每日 ${t.daily_frequency} 次）
          </div>
          <div style="font-size:0.86rem; color:var(--muted);">期間：${escapeHtml(t.start_date)} ～ ${escapeHtml(t.end_date)}</div>
          ${t.custom_notes ? `<div style="font-size:0.88rem; margin-top:4px;">個別叮嚀：${escapeHtml(t.custom_notes)}</div>` : ""}
        `;
        div.querySelector(".del-task-btn").addEventListener("click", async () => {
          await api(`/api/therapist/tasks/${t.id}`, { method: "DELETE" });
          showToast("已刪除指派任務");
          await loadTherapistOverview();
        });
        tasksWrap.appendChild(div);
      });
    }

    const repWrap = $("therapistReportsList");
    repWrap.innerHTML = "";
    if (data.reports.length === 0) {
      repWrap.innerHTML = `<div class="card-subtle">目前沒有符合篩選條件的病人回報紀錄</div>`;
    } else {
      const statusMap = { completed: "全部完成", partial: "部分完成", missed: "未完成" };
      data.reports.forEach((r) => {
        const unitStr = r.unit === "seconds" ? "秒" : "下";
        const isAlert = r.pain_level >= 5 || r.has_difficulty;
        const card = document.createElement("div");
        card.className = "card-subtle";
        card.style.marginBottom = "12px";
        if (isAlert) {
          card.style.borderColor = "#c43c35";
          card.style.background = "#fff5f5";
        }
        card.innerHTML = `
          <div class="between">
            <div>
              <span class="pill">${escapeHtml(r.report_date)}</span>
              <strong style="margin-left:6px;">${escapeHtml(r.patient_code)} ${escapeHtml(r.patient_name)}</strong>
              — <strong>${escapeHtml(r.exercise_name)}</strong>
              <span style="font-size:0.85rem; color:var(--muted);">(${r.dosage_value}${unitStr}×${r.sets}組)</span>
            </div>
            <div class="row-flex">
              <span class="pill ${r.status === "completed" ? "pill-ok" : r.status === "partial" ? "pill-warn" : ""}">${statusMap[r.status]}</span>
              <span class="pill ${r.pain_level >= 5 ? "pill-danger" : ""}">疼痛 ${r.pain_level}/10</span>
              ${r.has_difficulty ? '<span class="pill pill-danger">⚠️ 反映困難</span>' : ""}
              ${
                r.therapist_confirmed
                  ? '<span class="pill pill-ok">✓ 治療師已確認</span>'
                  : `<button type="button" class="btn btn-sm btn-primary confirm-rep-btn">✓ 確認完成</button>`
              }
            </div>
          </div>
          <div style="margin-top:6px; font-size:0.94rem;">
            實際完成：<strong>${r.actual_sets} / ${r.sets} 組</strong>
            ${r.difficulty_note ? ` ｜ 困難說明：<strong>${escapeHtml(r.difficulty_note)}</strong>` : ""}
            ${r.notes ? ` ｜ 病人備註：${escapeHtml(r.notes)}` : ""}
          </div>
          ${r.video_url ? `<div style="margin-top:8px;"><strong>🎥 病人上傳運動影片：</strong><video class="video-player" controls preload="metadata" src="${escapeHtml(r.video_url)}"></video></div>` : ""}
        `;
        const cBtn = card.querySelector(".confirm-rep-btn");
        if (cBtn) {
          cBtn.addEventListener("click", async () => {
            await api("/api/therapist/reports/confirm", {
              method: "POST",
              body: JSON.stringify({ report_id: r.id }),
            });
            window.dinoVoice.playCheck();
            showToast("已確認該筆復健回報！");
            await loadTherapistOverview();
          });
        }
        repWrap.appendChild(card);
      });
    }
  }

  $("openNewPatientBtn").addEventListener("click", () => $("newPatientModalBackdrop").classList.remove("hidden"));
  $("closeNewPatientModalBtn").addEventListener("click", () => $("newPatientModalBackdrop").classList.add("hidden"));

  $("newPatientForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/therapist/patients", {
        method: "POST",
        body: JSON.stringify({
          display_name: $("newPatientName").value.trim(),
          password: $("newPatientPassword").value.trim(),
          starter_dino_id: $("newPatientStarterDino").value,
        }),
      });
      $("newPatientModalBackdrop").classList.add("hidden");
      $("newPatientName").value = "";
      $("newPatientCredBox").classList.remove("hidden");
      $("newPatientCredText").innerHTML = `姓名：<strong>${escapeHtml(res.patient.display_name)}</strong> ｜ 病人代碼：<strong>${escapeHtml(res.patient.patient_code)}</strong> ｜ 密碼：<strong>${escapeHtml(res.patient.password)}</strong>`;
      window.dinoVoice.playCheck();
      showToast(`已建立病人 ${res.patient.patient_code}`);
      await loadTherapistOverview();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.querySelectorAll('input[name="taskMode"]').forEach((r) => {
    r.addEventListener("change", () => {
      const isCustom = r.value === "custom";
      $("templateSelectWrap").classList.toggle("hidden", isCustom);
      $("customExerciseFields").classList.toggle("hidden", !isCustom);
      $("assignError").textContent = "";
    });
  });

  $("assignUnit").addEventListener("change", () => {
    const isSec = $("assignUnit").value === "seconds";
    $("assignDosageLabel").textContent = isSec ? "每組幾秒" : "每組幾下";
    if (isSec && Number($("assignDosage").value) === 10) $("assignDosage").value = 30;
    if (!isSec && Number($("assignDosage").value) === 30) $("assignDosage").value = 10;
  });

  $("assignTaskForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("assignError").textContent = "";
    const isCustom = document.querySelector('input[name="taskMode"]:checked').value === "custom";
    if (isCustom && (!$("customExerciseName").value.trim() || !$("customExerciseInst").value.trim())) {
      $("assignError").textContent = "自訂運動請填寫「自訂運動名稱」與「動作說明」";
      return;
    }
    try {
      await api("/api/therapist/tasks", {
        method: "POST",
        body: JSON.stringify({
          patient_id: Number($("assignPatientSelect").value),
          is_custom: isCustom,
          template_id: isCustom ? null : Number($("assignTemplateSelect").value),
          exercise_name: $("customExerciseName").value.trim(),
          instructions: $("customExerciseInst").value.trim(),
          precautions: $("customExercisePrec").value.trim(),
          unit: $("assignUnit").value,
          dosage_value: Number($("assignDosage").value),
          sets: Number($("assignSets").value),
          daily_frequency: Number($("assignFreq").value),
          start_date: $("assignStartDate").value,
          end_date: $("assignEndDate").value,
          custom_notes: $("assignNotes").value.trim(),
        }),
      });
      window.dinoVoice.playCheck();
      $("assignNotes").value = "";
      $("customExerciseName").value = "";
      $("customExerciseInst").value = "";
      $("customExercisePrec").value = "";
      showToast("已發布任務！病人端已可立即查看。");
      await loadTherapistOverview();
    } catch (err) {
      $("assignError").textContent = err.message;
    }
  });

  $("filterTaskPatient").addEventListener("change", loadTherapistOverview);
  $("reportFilterPatient").addEventListener("change", loadTherapistOverview);
  $("reportFilterDate").addEventListener("change", loadTherapistOverview);
  $("clearReportFilterBtn").addEventListener("click", () => {
    $("reportFilterPatient").value = "";
    $("reportFilterDate").value = "";
    loadTherapistOverview();
  });

  function resetTemplateForm() {
    $("editingTemplateId").value = "";
    $("tplName").value = "";
    $("tplInst").value = "";
    $("tplPrec").value = "";
    $("templateFormTitle").textContent = "新增運動範本";
    $("cancelEditTemplateBtn").classList.add("hidden");
  }

  $("cancelEditTemplateBtn").addEventListener("click", resetTemplateForm);
  $("templateForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = $("editingTemplateId").value;
    const payload = {
      name: $("tplName").value.trim(),
      instructions: $("tplInst").value.trim(),
      precautions: $("tplPrec").value.trim(),
    };
    try {
      if (editId) {
        await api(`/api/therapist/templates/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("已更新運動範本");
      } else {
        await api("/api/therapist/templates", { method: "POST", body: JSON.stringify(payload) });
        showToast("已新增運動範本");
      }
      resetTemplateForm();
      window.dinoVoice.playCheck();
      await loadTherapistOverview();
    } catch (err) {
      showToast(err.message);
    }
  });

  // ---- Boot ----
  async function boot() {
    syncAudioUI();
    startReminderLoop();
    $("sidePartnerArt")?.addEventListener("click", () => {
      if (!state.dashboard?.partner) return;
      const p = state.dashboard.partner;
      const line = window.dinoVoice.playDinoVoice(p, p.personality, "click_interact");
      $("sidePartnerQuote").textContent = `「${line}」`;
      refreshSidePartnerArt("happy");
    });
    $("partnerPageStage")?.addEventListener("click", () => {
      if (!state.dashboard?.partner) return;
      const p = state.dashboard.partner;
      const line = window.dinoVoice.playDinoVoice(p, p.personality, "click_interact");
      if ($("partnerPageQuote")) $("partnerPageQuote").textContent = `「${line}」`;
      if ($("partnerBubble")) $("partnerBubble").textContent = line;
      $("partnerPageStage").innerHTML = window.PokemonDinoArt.renderDinoSVG(p, {
        size: 185, animClass: "dino-anim-cheer", mood: "happy", dinoLevel: p.dino_level || 1,
      });
      showToast(`💖 ${line}`);
    });
    const saved = localStorage.getItem("dw4_user");
    if (saved) {
      try {
        state.user = JSON.parse(saved);
        await enterApp();
        return;
      } catch (_) {
        localStorage.removeItem("dw4_user");
      }
    }
    await loadDemoAccounts();
  }

  boot();
})();
