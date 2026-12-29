"use strict";
if (window.beanStartup) {
  if (window.beanStartup.parts) window.beanStartup.parts.add("access");
  else window.beanStartup.failed = true; // a v47 core cannot use this script
}
/* Drop the Bean: keyboard, switch and screen-reader controls.
   Back always takes the safe way out. In particular, a note's Done
   callback may replay a level, and a save choice has no Cancel button. */
function goBack() {
  const field = document.activeElement;
  if (field && [nameInput, makerInput, playerInput, codeBox, restoreBox].includes(field)) {
    field.blur();
    return true;
  }
  if (!levelsReady || overlay?.saving) return true;
  if (opening) { finishOpening(); return true; }
  if (!overlay && screen === "home" && !purchase && !discovery) return false;
  if (press && cv.hasPointerCapture?.(press.id)) cv.releasePointerCapture(press.id);
  checkpointDrag();
  press = drag = rowDrag = chapDrag = shopDrag = tapPulse = exitFrame = null;
  buttons = [];
  gameAccess.invalidate();
  if (aim) cancelAim();
  else if (purchase || discovery || (!overlay && stickerPlaying())) skipReward(overlay);
  else if (overlay) {
    switch (overlay.kind) {
      case "pause": case "stars": resumePlay(); break;
      case "rules":
        rememberRules((overlay.visible || []).filter(id => newRules.includes(id)));
        overlay = overlay.prev || null;
        break;
      case "loadsave":
        if (overlay.exportIndex != null) { overlay.exportIndex = null; codeBox.value = makeCode(); }
        else if (overlay.choices) decideLater();
        else overlay = null;
        break;
      case "buy": buyNo(); break;
      case "roompick": if (overlay.preview) overlay.preview = false; else closePicker(); break;
      case "twist": closeTwist(); break;
      case "win": case "lose": goHome(); break;
      case "stuck":
        // The card's fallback can restart from scratch. Keep that an
        // explicit choice if the search found no safe step to return to.
        if (lastSafe && !recovery) goBackSafe();
        else goHome();
        break;
      default: overlay = overlay.prev || null;
    }
  } else if (screen === "game") {
    if (assist) cancelAssist(); // no half-played Paw or charge
    thinking = null;
    pauseGame();
  } else if (screen === "backup") {
    if (saveBlocked) return true;
    if (backupCodesOnly()) showCode = false;
    else go(backupFrom);
  } else if (screen === "shop") closePreview();
  else if (screen === "maker" || screen === "goodnight") makerBack();
  else if (screen === "mycat" && catFromShop) openShop("mycat");
  else if (screen === "room" && decorating) { decorating = false; roomFocus = roomTry = null; }
  else if (screen === "chapters") go("levels");
  else goTab("home");  // leaving setup never marks it complete
  return true;
}
window.gameBack = goBack;

const gameAccess = (() => {
  const root = document.getElementById("access"), live = document.getElementById("spoken");
  // Some art and rules tools load the scripts without an HTML page.
  if (!root?.appendChild || !live) return { sync() {}, invalidate() {} };
  const panel = document.createElement("section"), heading = document.createElement("h1"), info = document.createElement("p");
  heading.id = "accessTitle"; heading.tabIndex = -1;
  info.id = "accessInfo";
  panel.setAttribute("aria-labelledby", heading.id);
  panel.setAttribute("aria-describedby", info.id);
  panel.append(live, heading, info);
  root.appendChild(panel);
  const say = words => { live.textContent = words; };
  const stars = n => counted(n, "star");
  const dirs = ["Up", "Down", "Left", "Right"];
  const color = key => skin(key) === "f" ? "Teal, " + catName("f") : coatName(skin(key));
  const place = (r, c) => "row " + (r + 1) + " column " + (c + 1);
  const ordered = b => bedCells(b).sort(([r, c], [y, x]) => r - y || c - x);
  const position = b => place(...ordered(b)[0]);
  const bedName = b => color(b.color) + " bed";
  function bedLabel(b) {
    let name = bedName(b) + ", needs " + b.need + (b.need === 1 ? " cat, " : " cats, ") + position(b);
    if (isLocked(b)) name += ", locked until you fill the " + color(layers[b.lock].color) + " bed";
    if (b.axis) name += b.axis === "h" ? ", left or right only" : ", up or down only";
    if (b.under) name += ", " + color(b.under.color) + " bed underneath";
    if (b.cells.length > 1) name += ", also covers " + ordered(b).slice(1).map(p => place(...p)).join(", ");
    return name;
  }
  function catLabel(cat) {
    const name = cat.hidden && !peeking() ? "blanket" : color(cat.color) + " cat";
    return gateShut(cat) ? name + " behind " + color(cat.gate) + " gate" : name;
  }
  function guide() {
    const g = guideRuns[guideIdx], b = g && beds.find(b => b.id === g.bed);
    return b && !aim && !thinking && !assist && b.r === g.start[0] && b.c === g.start[1] && canStep(b, ...g.path[0]) ?
      "Guide. Move the " + bedName(b) + " " + dirs[wayOf(...g.path[0])].toLowerCase() + "." : "";
  }
  let reading = -1;
  function describeBoard() {
    reading = 0;
    invalidate();
    say(rows + " rows, " + cols + " columns. " + counted(catsLeft, "cat") + " left. " +
      counted(slides, "step") + ". " + stars(starsNow()) + ". " +
      (attemptTimer ? clock(timeLeft) + " left." : t("move_goal", starMarks(L.best)[0]) + ".") +
      " " + guide() + " " + describeRow(0));
  }
  function describeRow(r) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const b = bedAtCell(r, c), cat = floorCats[r][c], rug = rugs[r * cols + c];
      const names = [];
      if (b) names.push(bedName(b) + (isLocked(b) ? ", locked" : ""));
      if (cat) names.push(catLabel(cat));
      if (rug) names.push(color(rug) + " rug");
      if (walls[r][c]) names.push("block");
      if (creaky[r][c]) names.push(creaky[r][c] === 2 ? "hole" : "creaky board");
      if (ballAt(r, c) >= 0) names.push("yarn");
      if (oneway[r][c] >= 0) names.push("arrow " + dirs[oneway[r][c]]);
      row.push((c + 1) + " " + (names.join(" on ") || "empty"));
    }
    return "Row " + (r + 1) + ". " + row.join(", ") + ".";
  }
  function barriers() {
    const shut = new Set();
    for (const b of beds) if (isLocked(b)) shut.add(bedName(b) + " at " + position(b));
    floorCats.forEach((row, r) => row.forEach((cat, c) => {
      if (cat && gateShut(cat)) shut.add(color(cat.gate) + " gate at " + place(r, c));
    }));
    return shut;
  }
  function revealed() {
    const cats = [];
    floorCats.forEach((row, r) => row.forEach((cat, c) => {
      if (cat?.hidden) cats.push(catLabel(cat) + ", " + place(r, c));
    }));
    return "Peek. " + cats.join(". ") + ".";
  }

  // Only explain a refusal after the real drag has refused it. Never
  // guess whether to allow a move or reveal the color under a blanket.
  function obstruction(b, dr, dc) {
    if (isLocked(b)) return "lock. Fill the " + color(layers[b.lock].color) + " bed first";
    if (b.axis === "h" && dr || b.axis === "v" && dc) return "rails";
    const arrow = arrowsRefuse(b, dr, dc)[0];
    if (arrow) return "one way arrow " + dirs[oneway[arrow[0]][arrow[1]]];
    for (const [y, x] of bedCells(b)) {
      const r = y + dr, c = x + dc;
      if (r < 0 || c < 0 || r >= rows || c >= cols) return "edge";
      const other = bedAtCell(r, c, b), rug = rugs[r * cols + c], cat = floorCats[r][c];
      if (other) return bedName(other);
      if (walls[r][c]) return "block";
      if (creaky[r][c] === 2) return "hole";
      if (rug && rug !== b.color) return color(rug) + " rug";
      if (cat && (cat.color !== b.color || gateShut(cat))) return catLabel(cat);
      if (ballAt(r, c) >= 0 && !ballCanGo(r + dr, c + dc, b, dr, dc)) return "yarn";
    }
    return "too many cats";
  }

  let selected = null, dirty = true, last = {}, movement = "";
  const invalidate = () => { dirty = true; };
  const playable = () => screen === "game" && !opening && !overlay && !paused && !beforeTurn && !finished && !assist && !stuck && !press && !drag;
  function move(b, direction) {
    if (!playable() || aim || !beds.includes(b)) return;
    const [dr, dc] = DIRS4[direction], before = slides, left = catsLeft;
    lastInput = time;
    selected = b; reading = -1;
    if (!isLocked(b)) {
      beginDrag(b, gx + b.c * cell, gy + b.r * cell);
      dragTo(gx + (b.c + dc) * cell, gy + (b.r + dr) * cell);
      release();
    }
    invalidate();
    if (slides === before) return say("Blocked by " + obstruction(b, dr, dc) + ".");
    const count = left - catsLeft;
    let result = "Moved " + dirs[direction].toLowerCase() + ". " + position(b) + ". ";
    if (count) result += (count === 1 ? "Cat tucked in. " : count + " cats tucked in. ") + catsLeft + " left. ";
    if (b.under && !b.need) result += color(b.under.color) + " bed revealed. ";
    if (finished) result += t("win") + " " + stars(overlay.stars) + ".";
    else result += guide();
    movement = result;
  }

  function listRange(prefix) {
    const entries = buttons.filter(b => b.label?.startsWith(prefix));
    return [entries[0], entries.at(-1)].filter(Boolean).map(b => b.label.split(",")[0]).join(" to ");
  }
  function pageText(o) {
    if (recoveryText) return ["Let’s try again", recoveryText];
    if (!levelsReady) return ["Couldn't load the levels.", "Your progress hasn’t been changed."];
    if (opening) return ["Drop the Bean"];
    if (turnPrompt()) return [t("upright")];
    if (o) switch (o.kind) {
      case "win": return [t("win") + " " + stars(o.stars), [o.perfect && t("perfect"), counted(o.coins, "coin"), ...winNews(o)].filter(Boolean).join(". ")];
      case "lose": return [t("lose"), catsRemaining() + (canSnooze() ?
        " " + (S.pu.snooze ? t("use_snooze") : "Snooze for " + counted(routePrice("snooze"), "coin")) + ". " + t("snooze_cap") : "")];
      case "pause": return [t("paused"), attemptTimer ? t(snoozed ? "star_snooze" : "star_rule") : t("move_goal", starMarks(L.best)[0])];
      case "restart": return [t("restart_q"), "You can undo a restart."];
      case "replace": return [t("replace_spot", S.spot.level + 1), t("replace_warn")];
      case "stuck": return [t("stuck"), t(attemptTimer ? "stuck2" : "stuck_free")];
      case "twist": return t(TWISTS[o.tw][0]);
      case "route": return o.free ? ["Free Paw", "Paw tucks in the next cat for free." + (o.warn ? " " + t("route_warn") : "")] : [t("pu_" + o.id), (o.id === "treat" || o.wait ?
        bedName(layers[o.path[0][0]]) + (o.wait ? " first, " : ", ") +
        (o.id === "treat" ? o.path.slice(0, o.count).map(([, r, c]) => dirs[wayOf(r, c)]).join(", ") + ". " : "") +
        t(o.count === 1 ? "paw_one" : "paw_moves", o.count) + ". " + (pawSetup(o) ? "No cat yet. " : "") : "") + (o.warn ? t("route_warn") : "")];
      case "filter": return ["Filter"];
      case "today": return ["Today"];
      case "settings": return [t("settings")];
      case "more": return ["More", "Version " + GAME_VERSION];
      case "rules": return [t("how_play"), o.detail];
      case "stars": return ["Stars and treasure", o.detail];
      case "keepsakes": return [t("keepsakes"), o.detail];
      case "choose": return o.what === "shapes" ? ["Shapes on cats", "Match each cat to its bed. Try turning shapes on or off."] : [t("pick_" + o.what), o.detail || (!S.sound && o.what === "meow" ? "Turn on Sound effects to hear a preview." : "")];
      case "buy": return [t("buy_q", o.item.name), counted(o.item.price, "coin") + ". " + t("buy_have", S.coins)];
      case "loadsave":
        if (o.exportIndex != null) return ["Backup code for game " + (o.exportIndex + 1), t("backup_skip") + " " + t("backup_photo")];
        return [o.choices ? "Which game should we keep?" : t("load_sure"), (o.choices ?
        "Only the game you choose will stay." : t("load_current", stars(totalStars())) + ". " + t("load_incoming", stars(starSum(o.got))) +
        ". " + (missingCats(o.got).length ? "Loading will remove " + missingCats(o.got).join(", ") + ". " : "") +
        t("backup_skip") + " " + t("backup_photo")) + " " + (o.error || "")];
      case "roompick": return [chipName(decorOf(o.spot)), o.detail || t("try_tip")];
      case "note": return [t("note_from", o.n + 1, chapterTitle(o.n)), noteText(o.n)];
      case "complete": return [t("win"), S.stars[nextUnsolved()] ? "All " + LEVELS.length.toLocaleString() + " levels complete." : "You reached the last bed!"];
      case "calendar": return [t("gift_week"), calendarDay() + " of 7 days"];
      case "treasure": case "chest": return [t("chest_title"), t("chest_coins", o.coins) + (o.item ? ", " + t(o.item.join("_")) : "")];
      case "gift": return o.christmas ? [t("xmas_title"), t("xmas_set")] : [t("gift_from", catName(o.key)),
        [o.got.coins && t("gift_coins", o.got.coins), o.got.pu && t("pu_" + o.got.pu), o.got.item && t("ri_" + o.got.item)].filter(Boolean).join(", ")];
    }
    switch (screen) {
      case "home": return [t("t_home"), counted(S.coins, "coin") + ". " + counted(levelsDone(), "level") + " complete."];
      case "levels": return [t("t_levels"), stars(totalStars()) + ". " + t("chapter_n", page + 1) + ", " + chapterTitle(page)];
      case "chapters": return [t("chapters"), listRange("Chapter ")];
      case "mycat": return [t(S.setup ? "mycat" : "pick_cat"), catName(S.hero) + ". " +
        (tryOn ? t(tryOn.slot + "_" + tryOn.id) + ". " + t("buy_tip") : catBio())];
      case "maker": return [makerTitle(), makerDescription()];
      case "goodnight": return ["Goodnight card", nightDescription()];
      case "shop": return [t("shop"), counted(S.coins, "coin") + ". " + (shopSelection ?
        "Preview. " + shopSelection.name + ". " + (shopSelection.kind === "pu" ? t("pu_" + shopSelection.id + "_d") +
        ". " + t("have", S.pu[shopSelection.id]) : shopButtonText(shopSelection)) : shopBox?.empty || "")];
      case "backup": return saveBlocked ? ["Can’t open your save", "Try again, load a file or paste your backup code."] : [t("backup"), [(playerBox ? backupStatus() + ". " + t("save_file_note") : ""),
        t("backup_skip") + " " + t("backup_photo"), showCode ? t("your_code") + ". " + t("have_code") : ""].join(" ")];
      case "room": return [t("room"), t("room_" + S.roomView) + (decorating ? ". " + t("room_tip") : "")];
      case "album": return [t("album"), t("tab_" + albumTab) + ", page " + t("page_of", albumPage + 1, albumPages) +
        ". " + stars(totalStars()) + (albumTab === "stats" ? ". " +
        (albumStats || []).map(([key, value]) => t(key) + " " + value).join(". ") : "")];
      case "game": return [isDaily ? t("daily") : t("level", levelIndex + 1), assist ? t("paw_busy") : aim ? t("aim_" + aim) :
        "Choose a bed. Use arrow keys or direction buttons to reach matching cats. " +
        (inlineRule && !seenCard(inlineRule) && !slides ? shortRules[inlineRule] + " " : "") +
        lessonWords().join(" ") + " " + guide()];
      default: return [t(screen)];
    }
  }

  // A real keyboard or assistive activation makes room for a labelled strip.
  // A software keyboard editing a name or code must not change the layout.
  let reserved = 0, programmatic = false;
  const fields = [nameInput, makerInput, playerInput, codeBox, restoreBox];
  function keys(on) {
    if (!!root.className === on) return;
    root.className = on ? "keys" : "";
  }
  function space() {
    if (press || drag) return reserved;
    keyTools = !!root.className;
    if (screen === "game" && !overlay && controls && controls.keys !== keyTools) layout();
    const scrolls = overlay ? cardScroll?.owner === overlay :
      screen === "shop" || screen === "chapters" || menuScroll?.owner === screen;
    reserved = keyTools && scrolls ? 54 : 0;
    return reserved;
  }
  function toolbar(list) {
    const side = screen === "game" && !overlay && controls?.side;
    const w = Math.min(520, side ? controls.w : W), mid = side ? controls.mid : W / 2;
    const y = side ? controls.by - 60 : H - safeArea().b - 51;
    const step = w / list.length;
    list.forEach((box, i) => Object.assign(box, { tool: true, x: mid - w / 2 + step * i, y, w: step, h: 48 }));
    return list;
  }
  function drawTools() {
    if (!keyTools || opening || last.screen !== screen || last.card !== overlay) return;
    for (const el of nodes.values()) {
      const b = el.control;
      if (!b.tool) continue;
      rr(b.x + 2, b.y + 1, b.w - 4, 45, 16); fs("#FFF8EC", "#976543", 1.5);
      fitLabel(b.short || b.label, b.x + b.w / 2, b.y + 24, 15, b.w - 10, INK, 800);
    }
  }
  function boardControls() {
    const at = new Map(buttons.filter(b => b.targetBed).map(b => [b.targetBed, b]));
    // A single occupied square avoids overlapping other beds in the bend of an L.
    const choices = aim === "swipe" ? buttons.filter(b => b.target === aim) :
      beds.filter(b => !aim || at.has(b)).map(b => {
        const [r, c] = ordered(b)[0];
        return { bed: b, target: aim, key: "bed" + b.id, order: r * cols + c, x: gx + c * cell, y: gy + r * cell, w: cell, h: cell,
          label: (aim ? t("pu_" + aim) + ", " : "") + bedLabel(b), state: b === selected,
          onTap: aim ? at.get(b).onTap : () => {
            selected = b; reading = -1;
            say(bedLabel(b) + ". Choose a direction.");
          } };
      }).sort((a, b) => a.order - b.order);
    if (!keyTools) return choices;
    const tools = [];
    if (reading >= 0) {
      for (const d of [-1, 1]) {
        const label = d < 0 ? "Previous row" : "Next row";
        tools.push({ key: label, label, short: d < 0 ? "Previous" : "Next", onTap: () => {
          reading = (reading + rows + d) % rows;
          say(describeRow(reading));
        } });
      }
      tools.push({ key: "describe", label: "Done reading", short: "Done", onTap: () => { reading = -1; } });
    } else {
      tools.push({ key: "describe", label: "Describe board", short: selected ? "Board" : "", onTap: describeBoard });
      if (selected && !aim) dirs.forEach((label, i) => {
        tools.push({ key: label, label, direction: i, onTap: () => move(selected, i) });
      });
    }
    if (aim) tools.push({ key: "cancel", label: "Cancel " + t("pu_" + aim), short: "Cancel", onTap: cancelAim });
    return choices.concat(toolbar(tools));
  }

  function paging(list) {
    const shop = screen === "shop", area = shop ? shopBox : chapBox;
    if (shop && (shopSelection || !area)) return;
    const scroll = shop ? S.shop.scroll[S.shop.filter] : chapScroll, max = shop ? area.max : Math.max(0, chapCount() * CHAP_ROW - area.h + 8);
    const step = shop ? area.step * area.visible : Math.max(1, Math.floor(area.h / CHAP_ROW) - 1) * CHAP_ROW;
    for (const d of [-1, 1]) {
      if (d < 0 ? scroll <= 0 : scroll >= max) continue;
      const label = (d < 0 ? "Previous " : "More ") + (shop ? "items" : "chapters");
      list.push({ key: label, label, short: d < 0 ? "Previous" : "More", onTap: () => {
        if (shop) {
          shopScroll(scroll + d * step);
          if (menuScroll) menuScroll.offset = menuScroll.overflow;
        } else chapScroll = Math.max(0, Math.min(max, scroll + d * step));
      } });
    }
  }
  function controlList(skipping) {
    if (opening || skipping) return [{ key: "skip", label: opening ? "Skip opening" : "Skip animation",
      x: 0, y: 0, w: W, h: H, onTap: opening ? finishOpening : () => skipReward(overlay) }, ...buttons.filter(b => b.notice)];
    if (aim && playable()) return boardControls();
    const list = buttons.filter(b => !b.targetBed), tools = [];
    const area = overlay ? cardScroll : menuScroll;
    if (reserved && area?.overflow) {
      const offset = area.offset, step = Math.max(48, area.end - (area.top || 0) - 64);
      for (const d of [-1, 1]) {
        if (d < 0 ? offset <= 0 : offset >= area.overflow) continue;
        const label = d < 0 ? "Scroll up" : "Scroll down";
        tools.push({ key: label, label, short: d < 0 ? "Up" : "Down",
          onTap: () => {
            const next = Math.max(0, Math.min(area.overflow, offset + step * d));
            if (overlay) overlay.scroll = next; else menuScroll.offset = next;
          } });
      }
    }
    if (playable()) {
      const bottom = list.findIndex(b => b.y >= gy);
      list.splice(bottom < 0 ? list.length : bottom, 0, ...boardControls());
    }
    if (reserved && !overlay && (screen === "shop" || screen === "chapters")) paging(tools);
    if (tools.length) list.push(...toolbar(tools));
    if (overlay?.exportIndex != null || recoveryText && codeBox.value) list.unshift({ field: codeBox });
    if (!overlay) {
      const insert = (field, box, before) => {
        if (!box) return;
        const index = list.findIndex(before);
        list.splice(index < 0 ? list.length : index, 0, { field });
      };
      if (screen === "maker" || screen === "goodnight") insert(makerInput, makerBox, b => b.label === "Delete" || b.label === "Previous choice" || b.label === "Share");
      if (screen === "mycat") insert(nameInput, nameBox, b => b.id === "make" || b.label === "Edit cat" || b.label === t("tab_cats") || b.label === t("start"));
      if (screen === "backup") {
        insert(playerInput, playerBox, b => b.label !== t("back"));
        insert(codeBox, codeBoxAt, b => b.label === t("copy"));
        insert(restoreBox, restoreBoxAt, b => b.label === t("restore"));
      }
    }
    return list;
  }

  function focus(el) {
    programmatic = true;
    try { el.focus({ preventScroll: true }); } finally { programmatic = false; }
  }
  const returns = new Map();
  let nodes = new Map();
  const makerPromptOpen = () => screen === "maker" && maker?.ask;
  function activate(el) {
    if (dirty || press || drag || !panel.contains(el) || last.card !== overlay || last.ask !== makerPromptOpen() || last.screen !== screen || last.aim !== aim) return;
    const box = el.control;
    // Do not carry an old press through a modal transition or a tap guard.
    if (box.target && !buttons.some(b => b.target === aim && (box.bed ? b.targetBed === box.bed : b.label === box.label))) return;
    if (!box.key && !buttons.some(b => (box.id ? b.id === box.id : b.label === box.label) && b.state === box.state)) return;
    if (box.bed && !beds.includes(box.bed)) return;
    keys(true);
    if (box.direction !== undefined) return box.onTap();
    wakeSound();
    lastInput = time;
    exitFrame = null;
    if (document.activeElement !== el) focus(el);
    invalidate();
    if (box.tool || box.key === "skip" || box.onTap === goBack) box.onTap();
    else if (box.notice) { if (aim) cancelAim(); box.onTap(); }
    else activateButton(box);
  }

  // Reconcile only after input, layout or a change in game information. Steady
  // animation never scans the buttons, reads layout or writes to the DOM.
  function sync() {
    if (press || drag || !overlay && (screen === "shop" && shopVel || screen === "chapters" && chapVel)) return;
    const running = screen === "game" && !overlay && !beforeTurn && !finished;
    const seconds = running && attemptTimer ? Math.ceil(timeLeft) : null, rating = running ? starsNow() : null;
    const scroll = overlay ? overlay.scroll : menuScroll?.offset;
    const position = screen === "mycat" ? catTab + rowScroll[catTab] : screen === "shop" ? S.shop.scroll[S.shop.filter] : screen === "chapters" ? chapScroll : 0;
    if (!dirty && last.keys === keyTools && last.seconds === seconds && last.rating === rating && last.reserved === reserved && last.position === position &&
        last.peek === peeking() && last.freed === freed && last.downloads === downloadedMusic.size &&
        last.albumTab === albumTab && last.showCode === showCode && last.tryOn === tryOn && last.preview === shopSelection && last.roomTry === roomTry && last.cardDetail === overlay?.detail &&
        last.screen === screen && last.ask === makerPromptOpen() && last.card === overlay && last.count === buttons.length &&
        last.unsaved === saveWarned && last.save === S && last.aim === aim && last.opening === opening && last.page === page && last.albumPage === albumPage &&
        last.notice === toastMsg && last.assist === assist && last.thinking === thinking &&
        last.slides === slides && last.guide === guideRuns && last.exportIndex === overlay?.exportIndex && last.error === overlay?.error &&
        last.scroll === scroll && last.lesson === overlay?.page &&
        last.width === W && last.height === H && last.left === canvasLeft && last.turn === beforeTurn && last.daily === homeUI.ready &&
        last.purchase === purchase && last.discovery === discovery && last.stickers === stickerEnd &&
        (!last.skipping || (rewardActive(overlay) && !rewardReady(overlay)))) return;
    dirty = false;
    const skipping = !opening && levelsReady && rewardActive(overlay) && !rewardReady(overlay);
    const ask = makerPromptOpen(), modal = !!(overlay || turnPrompt() || ask);
    const preview = screen === "shop" && shopSelection;
    const context = opening || (turnPrompt() && beforeTurn) || overlay || ask || preview || screen;
    const changed = last.context !== context, active = document.activeElement, prior = active?.control;
    if (changed && prior && (overlay?.prev === last.card || !last.card && (modal || preview))) returns.set(last.context, prior.key || prior.id || prior.label);
    if (last.screen !== screen) returns.clear();
    if (aim || screen !== "game" || !beds.includes(selected)) selected = null;
    if (!running || last.aim !== aim || last.level !== L) reading = -1;
    const [title, description = ""] = pageText(overlay);
    const detail = saveWarned ? unsavedLabel + ". " + description : description;
    if (heading.textContent !== title) heading.textContent = title;
    if (info.textContent !== detail) info.textContent = detail;
    if (changed) {
      panel.setAttribute("role", modal ? "dialog" : "region");
      if (modal) panel.setAttribute("aria-modal", "true");
      else panel.removeAttribute("aria-modal");
    }
    const next = new Map();
    let cursor = info.nextSibling;
    for (const box of controlList(skipping)) {
      if (box.field) {
        if (box.field !== cursor) panel.insertBefore(box.field, cursor);
        cursor = box.field.nextSibling;
        continue;
      }
      let id = box.key || box.id || box.label;
      if (next.has(id)) id += "#" + next.size;
      let el = !changed && nodes.get(id);
      if (!el) {
        el = document.createElement("button");
        el.type = "button";
        el.addEventListener("click", () => activate(el));
      }
      if (el.getAttribute("aria-label") !== box.label) el.setAttribute("aria-label", box.label);
      if (typeof box.state === "boolean") {
        if (el.getAttribute("aria-pressed") !== String(box.state)) el.setAttribute("aria-pressed", String(box.state));
      } else if (el.hasAttribute("aria-pressed")) el.removeAttribute("aria-pressed");
      const rect = "left:" + (box.x + canvasLeft) + "px;top:" + box.y + "px;width:" + box.w + "px;height:" + box.h + "px";
      if (el.rect !== rect) { el.style.cssText = rect; el.rect = rect; }
      if (box.tool && !el.className) el.className = "tool";
      el.control = box;
      if (cursor !== el) panel.insertBefore(el, cursor);
      cursor = el.nextSibling;
      next.set(id, el);
    }
    while (cursor) {
      const old = cursor; cursor = old.nextSibling;
      if (fields.includes(old)) document.body.appendChild(old); else old.remove();
    }
    nodes = next;
    if (!changed && last.exportIndex != null && overlay?.exportIndex == null)
      focus(nodes.get("Export") || heading);
    else if (!changed && last.exportIndex == null && overlay?.exportIndex != null)
      focus(heading);
    else if (keyTools && aim && (last.aim !== aim || !last.keys) && playable())
      focus([...nodes.values()].find(el => el.control.target) || heading);
    else if (changed) {
      const restore = nodes.get(returns.get(context));
      if (restore) returns.delete(context);
      if (modal || last.context) focus(restore || heading);
    } else if (prior && !panel.contains(active)) {
      const nearby = [...nodes.values()].find(el => prior.bed || prior.direction !== undefined ? el.control.bed :
        el.control.x === prior.x && el.control.y === prior.y);
      focus(nearby || heading);
    } else if (prior && document.activeElement !== active) focus(active);
    const notice = !noticesPaused() && toastMsg;
    const sameBoard = screen === "game" && L === last.level && last.save === S;
    const shut = running && (!sameBoard || !last.shut || last.slides !== slides || last.freed !== freed) ?
      barriers() : sameBoard ? last.shut : null;
    const updates = [];
    if (last.unsaved && !saveWarned) updates.push("Progress saved.");
    if (saveWarned && !last.unsaved && running) updates.push(unsavedLabel);
    if (movement) { updates.push(movement); movement = ""; }
    if (running && sameBoard) {
      if (peeking() && !last.peek) updates.push(revealed());
      if (last.shut && shut !== last.shut) for (const name of last.shut) if (!shut.has(name)) updates.push(name + " opened.");
      if (last.rating && rating !== last.rating) updates.push(stars(rating) + (attemptTimer ? ", " + clock(timeLeft) + " left." : "."));
    }
    if (notice && last.spoken !== notice) updates.push(notice.text);
    if (aim && last.aim !== aim) updates.push(t("aim_" + aim));
    else if (!modal && screen === "game" && last.guide !== guideRuns && guide()) updates.push(guide());
    if (last.error !== overlay?.error && overlay?.error) updates.push(overlay.error);
    if ((!changed && (last.detail !== detail || last.title !== title) && (overlay || screen !== "game")) ||
        changed && (overlay?.kind === "route" || overlay?.kind === "rules" || overlay?.kind === "win" || overlay?.kind === "lose"))
      updates.push(title + ". " + detail);
    if (updates.length) say(updates.join(" "));
    last = { context, screen, ask, unsaved: saveWarned, keys: keyTools, left: canvasLeft, scroll, seconds, rating, reserved, position, detail, title, level: L, shut,
      cardDetail: overlay?.detail, peek: peeking(), freed, downloads: downloadedMusic.size, albumTab, showCode, tryOn, roomTry, lesson: overlay?.page, card: overlay, count: buttons.length, save: S, aim, opening, skipping, notice: toastMsg,
      spoken: notice, purchase, discovery, stickers: stickerEnd, page, albumPage,
      preview: shopSelection, assist, thinking, slides, exportIndex: overlay?.exportIndex, guide: guideRuns, error: overlay?.error, width: W, height: H, turn: beforeTurn, daily: homeUI.ready };
    navigation();
  }

  document.addEventListener("keydown", e => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!fields.includes(e.target) && ["Tab", "Enter", " ", "PageDown", "PageUp", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) keys(true);
    if (e.key === "Escape") {
      if (!e.repeat && goBack()) e.preventDefault();
      return;
    }
    if (fields.includes(e.target) && !(e.key === "Tab" && overlay?.exportIndex != null)) return;
    const box = e.target?.control;
    if (e.key === "Tab" && (overlay || turnPrompt() || makerPromptOpen())) {
      const stops = [...nodes.values()];
      if (overlay?.exportIndex != null) stops.unshift(codeBox);
      const at = stops.indexOf(document.activeElement);
      if (at < 0 || at === (e.shiftKey ? 0 : stops.length - 1)) {
        e.preventDefault();
        focus(stops[e.shiftKey ? stops.length - 1 : 0] || heading);
      }
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      const down = e.key === "PageDown";
      const next = nodes.get(down ? "Scroll down" : "Scroll up") ||
        nodes.get((down ? "More " : "Previous ") + (screen === "shop" ? "items" : "chapters"));
      if (next) { e.preventDefault(); activate(next); }
    } else if (box && e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    else if (box && !aim && playable() && (box.bed || box.direction !== undefined)) {
      const direction = dirs.findIndex(d => e.key === "Arrow" + d);
      if (direction >= 0) {
        e.preventDefault();
        if (!e.repeat) { wakeSound(); move(box.bed || selected, direction); }
      }
    }
  });
  document.addEventListener("pointerdown", e => {
    if (e.target?.control?.tool) return;
    keys(false); reading = -1;
    selected = null;
  }, true);
  document.addEventListener("focusin", e => {
    if (!programmatic && e.target.control) keys(true);
  });
  for (const event of ["pointerup", "pointercancel", "input"]) document.addEventListener(event, e => {
    if (!e.target?.control?.tool) invalidate();
  }, true);
  window.addEventListener("resize", invalidate);

  // One same-URL entry while away from Home. Going Back consumes it
  // before another can be pushed. Home removes a spare after in-game
  // navigation. Never install a synthetic navigation stack in a frame
  // or on iOS, where a standalone edge swipe can leave the web app.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1 || navigator.standalone;
  let historyOn = !ios && window === window.top && !!window.history?.pushState;
  let unwinding = false, armed = false;
  function navigation() {
    if (!historyOn || opening || !levelsReady || unwinding) return;
    try {
      const guarded = history.state?.beanBack === true, home = screen === "home" && !overlay && !purchase && !discovery;
      if (!home && !guarded) history.pushState({ beanBack: true }, "");
      if (home && guarded && armed) { unwinding = true; history.back(); }
      armed = !home;
    } catch (e) { historyOn = false; }
  }
  if (historyOn) window.addEventListener("popstate", e => {
    if (armed && !unwinding && !e.state?.beanBack) goBack();
    unwinding = false;
    navigation();
  });
  return { sync, invalidate, space, drawTools };
})();
