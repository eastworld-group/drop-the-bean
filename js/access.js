"use strict";
/* Drop the Bean: keyboard, switch and screen-reader controls.
   Back always takes the safe way out. In particular, a note's Done
   callback may replay a level, and a save choice has no Cancel button. */
function goBack() {
  const field = document.activeElement;
  if (field && [nameInput, playerInput, codeBox, restoreBox].includes(field)) {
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
      case "roompick": closePicker(); break;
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
    if (backupCodesOnly()) showCode = false;
    else go(backupFrom);
  } else if (screen === "shop") leaveShop();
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
  const colors = { k: "Black", g: "Gray", o: "Orange", b: "Blue", w: "White", p: "Purple",
    m: "Green", a: "Pink", c: "Brown", z: "Teal", f: "Calico" };
  const color = key => skin(key) === "f" ? "Teal, " + catName("f") : colors[skin(key)];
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
  function describeBoard() {
    const lines = [rows + " rows, " + cols + " columns. " + catsLeft + (catsLeft === 1 ? " cat left. " : " cats left. ") +
      slides + (slides === 1 ? " step. " : " steps. ") + stars(starsNow()) + ". " +
      (attemptTimer ? clock(timeLeft) + " left." : t("move_goal", starMarks(L.best)[0]) + "."), guide()];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const b = bedAtCell(r, c), cat = floorCats[r][c], rug = rugs[r * cols + c];
        const names = [];
        if (b) names.push(bedName(b));
        if (cat) names.push(catLabel(cat));
        if (rug) names.push(color(rug) + " rug");
        if (walls[r][c]) names.push("block");
        if (creaky[r][c]) names.push(creaky[r][c] === 2 ? "hole" : "creaky board");
        if (ballAt(r, c) >= 0) names.push("yarn");
        if (oneway[r][c] >= 0) names.push("arrow " + dirs[oneway[r][c]]);
        row.push((c + 1) + " " + (names.join(" on ") || "empty"));
      }
      lines.push("Row " + (r + 1) + ". " + row.join(", ") + ".");
    }
    say(lines.join(" "));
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

  let selected = null, dirty = true, last = {};
  const invalidate = () => { dirty = true; };
  const playable = () => screen === "game" && !opening && !overlay && !paused && !beforeTurn && !finished && !assist && !stuck && !press && !drag;
  function move(b, direction) {
    if (!playable() || aim || !beds.includes(b)) return;
    const [dr, dc] = DIRS4[direction], before = slides, left = catsLeft;
    lastInput = time;
    selected = b;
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
    say(result);
  }

  function pageText(o) {
    if (!levelsReady) return ["Couldn't load the levels.", "Your progress hasn’t been changed."];
    if (opening) return ["Drop the Bean"];
    if (turnPrompt()) return [t("upright")];
    if (o) switch (o.kind) {
      case "win": return [t("win") + " " + stars(o.stars), [t("move_done", slides), counted(o.coins, "coin"), ...winNews(o)].join(". ")];
      case "lose": return [t("lose")];
      case "pause": return [t("paused"), attemptTimer ? t(snoozed ? "star_snooze" : "star_rule") : t("move_goal", starMarks(L.best)[0])];
      case "restart": return [t("restart_q"), t("level", levelIndex + 1)];
      case "replace": return [t("replace_spot", S.spot.level + 1), t("replace_warn")];
      case "stuck": return [t("stuck"), t(attemptTimer ? "stuck2" : "stuck_free")];
      case "twist": return t(TWISTS[o.tw][0]);
      case "route": return [t("pu_" + o.id), (o.id === "treat" ?
        bedName(layers[o.path[0][0]]) + ", " + t(o.count === 1 ? "paw_one" : "paw_moves", o.count) + ". " : "") + (o.warn ? t("route_warn") : "")];
      case "settings": return [t("settings"), "Version " + GAME_VERSION];
      case "rules": return [t("how_play"), o.detail];
      case "stars": return ["Stars and treasure", o.detail];
      case "keepsakes": return [t("keepsakes"), o.detail];
      case "choose": return o.what === "shapes" ? ["Color shapes", "Match each cat to its bed. Try turning shapes on or off."] : [t("pick_" + o.what)];
      case "buy": return [t("buy_q", o.item.name), counted(o.item.price, "coin") + ". " + t("buy_have", S.coins)];
      case "loadsave":
        if (o.exportIndex != null) return ["Backup code for game " + (o.exportIndex + 1), t("backup_skip") + " " + t("backup_photo")];
        return [o.choices ? "Which game should we keep?" : t("load_sure"), (o.choices ?
        "Only the game you choose will stay." : t("load_current", stars(totalStars())) + ". " + t("load_incoming", stars(starSum(o.got))) +
        ". " + t("backup_skip") + " " + t("backup_photo")) + " " + (o.error || "")];
      case "roompick": return [chipName(decorOf(o.spot)), t("try_tip")];
      case "note": return [t("note_from", o.n + 1, chapterName(o.n)), noteText(o.n)];
      case "calendar": return [t("gift_week"), calendarDay() + " of 7 days"];
      case "chest": return [t("chest_title"), t("chest_coins", o.coins) + (o.item ? ", " + t(o.item.join("_")) : "")];
      case "gift": return o.christmas ? [t("xmas_title"), t("xmas_set")] : [t("gift_from", catName(o.key)),
        [o.got.coins && t("gift_coins", o.got.coins), o.got.pu && t("pu_" + o.got.pu), o.got.item && t("ri_" + o.got.item)].filter(Boolean).join(", ")];
    }
    switch (screen) {
      case "home": return [t("t_home"), counted(S.coins, "coin") + ", " + stars(totalStars()) + ". " + counted(levelsDone(), "level") + " complete."];
      case "levels": return [t("t_levels"), t("chapter_n", page + 1) + ", " + chapterName(page)];
      case "mycat": return [t(S.setup ? "mycat" : "pick_cat"), catName(S.hero) + ". " + t("b_" + S.hero)];
      case "shop": return [t("shop"), counted(S.coins, "coin")];
      case "backup": return [t("backup"), t("backup_skip") + " " + t("backup_photo")];
      case "room": return [t("room"), t("room_" + S.roomView)];
      case "album": return [t("album"), t("tab_" + albumTab) + ", page " + (albumPage + 1) + ". " + stars(totalStars()) +
        (albumTab === "stickers" ? ". " + levelsDone() + " levels, " + S.stats.cats + " cats tucked in, " +
          perfectCount() + " perfect levels, " + chaptersDone() + " chapters, " + S.stats.gifts + " gifts." : "")];
      case "game": return [isDaily ? t("daily") : t("level", levelIndex + 1), assist ? t("paw_busy") : aim ? t("aim_" + aim) :
        "Choose a bed. Use arrow keys or direction buttons to reach matching cats. " +
        (hintWordsShown() && L.hint !== "h_drag" ? t(L.hint).join(" ") + " " : "") + guide()];
      default: return [t(screen)];
    }
  }

  // A claimed bed stays the same button as it slides. A multi-square
  // helper target also gets one stop, even though touch has one per cell.
  function boardControls() {
    const list = [], width = cols * cell, height = rows * cell;
    const at = new Map(buttons.filter(b => b.targetBed).map(b => [b.targetBed, b]));
    const { mid, w, y, compact } = controls;
    list.push({ key: "describe", x: mid - (w - 144) / 2, y: y + 6, w: w - 144, h: 44, label: "Describe board", onTap: describeBoard });
    if (aim) list.push({ key: "cancel", x: W - w + (compact ? 54 : 16), y: y + (compact ? 0 : 62), w: w - (compact ? 108 : 32), h: 44, label: "Cancel " + t("pu_" + aim), onTap: cancelAim });
    if (aim === "swipe") return list;
    const choices = beds.filter(b => !aim || at.has(b)).map(b => {
      const cells = ordered(b), [r, c] = cells[0];
      const left = Math.min(...cells.map(p => p[1])), right = Math.max(...cells.map(p => p[1]));
      return { bed: b, target: aim, key: "bed" + b.id, order: r * cols + c, x: gx + left * cell, y: gy + r * cell,
        w: (1 + right - left) * cell, h: (1 + cells[cells.length - 1][0] - r) * cell,
        label: (aim ? t("pu_" + aim) + ", " : "") + bedLabel(b), state: b === selected,
        onTap: aim ? at.get(b).onTap : () => {
          selected = b;
          say(bedLabel(b) + ". Choose a direction.");
        } };
    }).sort((a, b) => a.order - b.order);
    for (const item of choices) {
      list.push(item);
      if (item.bed !== selected || aim) continue;
      dirs.forEach((label, i) => {
        const [dr, dc] = DIRS4[i], size = Math.min(48, cell);
        list.push({ key: label, label, direction: i, onTap: () => move(item.bed, i),
          x: gx + (width - size) * (1 + dc) / 2, y: gy + (height - size) * (1 + dr) / 2, w: size, h: size });
      });
    }
    return list;
  }

  function paging(list) {
    const shop = screen === "shop", area = shop ? shopBox : chapListBox();
    const scroll = shop ? S.shop.scroll[S.shop.filter] : chapScroll, max = shop ? area.max : chapMax();
    const y = shop ? area.y : area.top, step = Math.max(44, area.h - 80);
    for (const d of [-1, 1]) {
      if (d < 0 ? scroll <= 0 : scroll >= max) continue;
      const label = (d < 0 ? "Previous " : "More ") + (shop ? "items" : "chapters");
      list.push({ key: label, label, x: shop ? area.x : 12, y: d < 0 ? y : y + area.h - 44,
        w: shop ? area.w : W - 24, h: 44, onTap: () => {
          if (shop) shopScroll(scroll + d * step);
          else chapScroll = Math.max(0, Math.min(max, scroll + d * step));
        } });
    }
  }
  function controlList(skipping) {
    if (opening || skipping) return [{ key: "skip", label: opening ? "Skip opening" : "Skip animation",
      x: 0, y: 0, w: W, h: H, onTap: opening ? finishOpening : () => skipReward(overlay) }, ...buttons.filter(b => b.notice)];
    const list = buttons.filter(b => !b.targetBed);
    const area = overlay ? cardScroll : menuScroll;
    if (area?.overflow) {
      const offset = area.offset, step = Math.max(48, area.end - (area.top || 0) - 64);
      for (const d of [-1, 1]) {
        if (d < 0 ? offset <= 0 : offset >= area.overflow) continue;
        const label = d < 0 ? "Scroll up" : "Scroll down";
        list.push({ key: label, label, x: W / 2 - 64, y: d < 0 ? area.top || 0 : area.end - 48, w: 128, h: 48,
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
    if (!overlay && (screen === "shop" || screen === "chapters")) paging(list);
    return list;
  }

  const focus = el => el.focus({ preventScroll: true });
  const returns = new Map();
  let nodes = new Map();
  function activate(el) {
    if (dirty || press || drag || !panel.contains(el) || last.card !== overlay || last.screen !== screen || last.aim !== aim) return;
    const box = el.control;
    // Do not carry an old press through a modal transition or a tap guard.
    if (box.target && !buttons.some(b => b.target === aim && (box.bed ? b.targetBed === box.bed : b.label === box.label))) return;
    if (!box.key && !buttons.some(b => b.label === box.label && b.state === box.state)) return;
    if (box.bed && !beds.includes(box.bed)) return;
    if (box.key === "describe") return describeBoard();
    if (box.direction !== undefined) return box.onTap();
    wakeSound();
    lastInput = time;
    exitFrame = null;
    if (document.activeElement !== el) focus(el);
    invalidate();
    if (box.key === "skip" || box.onTap === goBack) box.onTap();
    else if (box.notice) { if (aim) cancelAim(); box.onTap(); }
    else activateButton(box);
  }

  // Reconcile only after an input, layout or game transition. Steady
  // animation never scans the buttons, reads layout or writes to the DOM.
  function sync() {
    if (press || drag || !overlay && (screen === "shop" && shopVel || screen === "chapters" && chapVel)) return;
    if (!dirty && last.screen === screen && last.card === overlay && last.count === buttons.length &&
        last.save === S && last.aim === aim && last.opening === opening && last.page === page && last.albumPage === albumPage &&
        last.notice === toastMsg && last.assist === assist && last.thinking === thinking &&
        last.slides === slides && last.guide === guideRuns && last.exportIndex === overlay?.exportIndex && last.error === overlay?.error &&
        last.scroll === (overlay ? overlay.scroll : menuScroll?.offset) && last.lesson === overlay?.page &&
        last.width === W && last.height === H && last.left === canvasLeft && last.turn === beforeTurn && last.daily === homeUI.ready &&
        last.purchase === purchase && last.discovery === discovery && last.stickers === stickerEnd &&
        (!last.skipping || rewardActive(overlay))) return;
    dirty = false;
    const skipping = !opening && levelsReady && rewardActive(overlay);
    const modal = !!(overlay || turnPrompt()), context = opening || (turnPrompt() && beforeTurn) || overlay || screen;
    const changed = last.context !== context, active = document.activeElement, prior = active?.control;
    if (changed && prior && (overlay?.prev === last.card || !last.card && modal)) returns.set(last.context, prior.key || prior.label);
    if (last.screen !== screen) returns.clear();
    if (aim || screen !== "game" || !beds.includes(selected)) selected = null;
    const [title, detail = ""] = pageText(overlay);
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
      let id = box.key || box.label;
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
      el.control = box;
      if (cursor !== el) panel.insertBefore(el, cursor);
      cursor = el.nextSibling;
      next.set(id, el);
    }
    while (cursor) { const old = cursor; cursor = old.nextSibling; old.remove(); }
    nodes = next;
    if (changed) {
      const restore = nodes.get(returns.get(context));
      if (restore) returns.delete(context);
      if (modal || last.context) focus(restore || heading);
    } else if (prior && !panel.contains(active)) {
      const nearby = [...nodes.values()].find(el => prior.bed || prior.direction !== undefined ? el.control.bed :
        el.control.x === prior.x && el.control.y === prior.y);
      focus(nearby || heading);
    } else if (prior && document.activeElement !== active) focus(active);
    const notice = !noticesPaused() && toastMsg;
    if (notice && last.spoken !== notice) say(notice.text);
    else if (aim && last.aim !== aim) say(t("aim_" + aim));
    else if (!modal && screen === "game" && last.guide !== guideRuns && guide()) say(guide());
    if (last.error !== overlay?.error && overlay?.error) say(overlay.error);
    last = { context, screen, left: canvasLeft, scroll: overlay ? overlay.scroll : menuScroll?.offset, lesson: overlay?.page, card: overlay, count: buttons.length, save: S, aim, opening, skipping, notice: toastMsg,
      spoken: notice, purchase, discovery, stickers: stickerEnd, page, albumPage,
      assist, thinking, slides, exportIndex: overlay?.exportIndex, guide: guideRuns, error: overlay?.error, width: W, height: H, turn: beforeTurn, daily: homeUI.ready };
    navigation();
  }

  document.addEventListener("keydown", e => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!root.className) root.className = "keys";
    if (e.key === "Escape") {
      if (!e.repeat && goBack()) e.preventDefault();
      return;
    }
    if (e.target === nameInput || e.target === playerInput || e.target === codeBox || e.target === restoreBox) return;
    const box = e.target?.control;
    if (e.key === "Tab" && (overlay || turnPrompt())) {
      const stops = [...nodes.values()], at = stops.indexOf(document.activeElement);
      if (at < 0 || at === (e.shiftKey ? 0 : stops.length - 1)) {
        e.preventDefault();
        focus(stops[e.shiftKey ? stops.length - 1 : 0] || heading);
      }
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      const next = nodes.get(e.key === "PageDown" ? "Scroll down" : "Scroll up");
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
  document.addEventListener("pointerdown", () => {
    if (root.className) root.className = "";
    selected = null;
  }, true);
  for (const event of ["pointerup", "pointercancel", "input"]) document.addEventListener(event, invalidate, true);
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
  return { sync, invalidate };
})();
