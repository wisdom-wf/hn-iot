const REGION_ORDER = ["中央综合大厅", "3# 平房", "2# 平房", "窑洞北段", "窑洞东段", "1# 平房", "入口与公共界面", "待复核点位"];
const VIEW_REGION = {
  campus: null, entrance: "入口与公共界面", hall: "中央综合大厅", cave: "窑洞北段",
  care: "中央综合大厅", network: "中央综合大厅", nursing: "2# 平房",
  sample: "窑洞北段", triple: "3# 平房", hub: "3# 平房",
};
const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
const norm = value => String(value || "").replace(/\s+/g, "").toLowerCase();
const CODE_ALIASES = {
  C01: "床头呼叫 呼叫按钮", C02: "卫浴拉绳 拉绳呼叫", C03: "墙面呼叫 公共区呼叫 呼叫按钮",
  C04: "门口指示灯 门灯", C07: "声光屏 接警", C08: "卫生间门灯", I14: "跌倒雷达 公共雷达",
  N04: "无线AP AP", N05: "弱电机柜 机柜", V01: "摄像机 摄像头", I19: "定位接收器 BLE",
};
const roomKey = (region, room) => `${region}\u0000${room}`;
const regionOrder = key => { const index = REGION_ORDER.indexOf(key); return index < 0 ? 99 : index; };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function createDeviceTree({ mount, devices, searchInput, emptyText, onFocus, onDetail }) {
  if (!mount) return null;
  const grouped = new Map();
  devices.forEach((device, index) => {
    const [region, room] = device.areaPath || ["待复核点位", "未分区"];
    if (!grouped.has(region)) grouped.set(region, new Map());
    if (!grouped.get(region).has(room)) grouped.get(region).set(room, []);
    grouped.get(region).get(room).push({ device, index });
  });

  const refs = { regions: new Map(), rooms: new Map(), devices: new Map() };
  const expandedRegions = new Set();
  const expandedRooms = new Set();
  let query = "";
  let selectedIndex = -1;

  const empty = element("div", "tree-empty", emptyText || "没有匹配的设备");
  empty.hidden = true;

  const regionKeys = [...grouped.keys()].sort((a, b) => regionOrder(a) - regionOrder(b) || collator.compare(a, b));
  regionKeys.forEach(region => {
    const regionRef = { button: null, children: null, count: null, total: 0, rooms: [] };
    const button = element("button", "tree-group");
    button.type = "button";
    button.dataset.treeToggle = "region";
    button.dataset.key = region;
    button.setAttribute("aria-expanded", "false");
    button.append(element("span", "tree-caret"), element("span", "tree-label", region));
    regionRef.count = element("span", "tree-count", "0");
    button.append(regionRef.count);
    const children = element("div", "tree-children");
    children.dataset.region = region;
    refs.regions.set(region, regionRef);
    regionRef.button = button;
    regionRef.children = children;

    const rooms = [...grouped.get(region).keys()].sort(collator.compare);
    rooms.forEach(room => {
      const key = roomKey(region, room);
      const items = grouped.get(region).get(room).slice().sort((a, b) => collator.compare(a.device.pointId, b.device.pointId));
      const roomRef = { key, button: null, children: null, count: null, items, total: items.length };
      const roomButton = element("button", "tree-room");
      roomButton.type = "button";
      roomButton.dataset.treeToggle = "room";
      roomButton.dataset.key = key;
      roomButton.setAttribute("aria-expanded", "false");
      roomButton.append(element("span", "tree-caret"), element("span", "tree-label", room));
      roomRef.count = element("span", "tree-count", String(items.length));
      roomButton.append(roomRef.count);
      const roomChildren = element("div", "tree-room-children");
      roomChildren.dataset.room = key;
      roomRef.button = roomButton;
      roomRef.children = roomChildren;
      refs.rooms.set(key, roomRef);
      regionRef.rooms.push(roomRef);
      regionRef.total += items.length;

      items.forEach(({ device, index }) => {
        const row = element("div", "tree-device");
        row.dataset.index = String(index);
        row.dataset.pointId = device.pointId;
        const main = element("button", "tree-device-main");
        main.type = "button";
        main.setAttribute("aria-label", `定位 ${device.info.title}`);
        main.append(element("span", "tree-dot"), element("span", "tree-device-name", device.info.title));
        const detail = element("button", "tree-detail-btn", "详情");
        detail.type = "button";
        detail.dataset.treeAction = "detail";
        detail.setAttribute("aria-label", `查看 ${device.info.title} 的详情`);
        row.append(main, detail);
        roomChildren.append(row);
        refs.devices.set(index, { index, row, device, searchText: norm(`${device.pointId} ${device.info.title} ${device.location} ${device.areaPath.join(" ")} ${CODE_ALIASES[device.code] || ""}`) });
      });

      roomButton.append(roomChildren);
      children.append(roomButton);
    });
    regionRef.count.textContent = String(regionRef.total);
    button.append(children);
    mount.append(button);
  });
  const searchResults = element("div", "tree-search-results");
  searchResults.hidden = true;
  mount.after(searchResults, empty);

  function syncSelectedRows() {
    document.querySelectorAll("#device-tree .tree-device, .tree-search-results .tree-device").forEach(row => {
      row.classList.toggle("selected", Number(row.dataset.index) === selectedIndex);
    });
  }

  function renderSearchResults(q) {
    searchResults.replaceChildren();
    const matched = [...refs.devices.values()].filter(ref => ref.searchText.includes(q));
    if (!matched.length) return;
    searchResults.append(element("div", "search-result-title", `搜索结果 · ${matched.length} 件`));
    matched.forEach(ref => {
      const row = element("div", "tree-device search-result");
      row.dataset.index = String(ref.index);
      row.dataset.pointId = ref.device.pointId;
      const main = element("button", "tree-device-main");
      main.type = "button";
      main.setAttribute("aria-label", `定位 ${ref.device.info.title}`);
      main.append(element("span", "tree-dot"), element("span", "tree-device-name", ref.device.info.title));
      const detail = element("button", "tree-detail-btn", "详情");
      detail.type = "button";
      detail.dataset.treeAction = "detail";
      detail.setAttribute("aria-label", `查看 ${ref.device.info.title} 的详情`);
      row.append(main, detail);
      searchResults.append(row);
    });
    syncSelectedRows();
  }

  function applyFilter() {
    const q = norm(query);
    if (q) {
      mount.hidden = true;
      searchResults.hidden = false;
      renderSearchResults(q);
      empty.hidden = searchResults.childElementCount > 1;
      return;
    }
    mount.hidden = false;
    searchResults.hidden = true;
    searchResults.replaceChildren();
    let anyResults = false;
    refs.regions.forEach((regionRef, region) => {
      let regionVisible = 0;
      regionRef.rooms.forEach(roomRef => {
        let roomVisible = 0;
        roomRef.items.forEach(({ index }) => {
          const ref = refs.devices.get(index);
          ref.row.hidden = false;
          roomVisible += 1;
        });
        roomRef.count.textContent = String(roomRef.total);
        roomRef.button.hidden = roomVisible === 0;
        roomRef.children.hidden = !expandedRooms.has(roomRef.key);
        roomRef.button.setAttribute("aria-expanded", String(expandedRooms.has(roomRef.key)));
        regionVisible += roomVisible;
      });
      regionRef.count.textContent = String(regionRef.total);
      regionRef.button.hidden = regionVisible === 0;
      regionRef.children.hidden = !expandedRegions.has(region);
      regionRef.button.setAttribute("aria-expanded", String(expandedRegions.has(region)));
      if (regionVisible > 0) anyResults = true;
    });
    empty.hidden = anyResults;
  }

  function revealDevice(index) {
    const device = devices[index];
    if (!device) return;
    const [region, room] = device.areaPath || ["待复核点位", "未分区"];
    expandedRegions.add(region);
    expandedRooms.add(roomKey(region, room));
    if (query) { query = ""; if (searchInput) searchInput.value = ""; }
    applyFilter();
  }

  function selectDevice(index, scroll = true) {
    selectedIndex = index;
    if (scroll && index >= 0) revealDevice(index);
    syncSelectedRows();
    const ref = refs.devices.get(index);
    if (scroll && ref) ref.row.scrollIntoView({ block: "nearest" });
  }

  function collapseAll() {
    expandedRegions.clear();
    expandedRooms.clear();
  }

  function setActiveView(view) {
    if (query) return;
    const region = VIEW_REGION[view] || null;
    expandedRegions.clear();
    expandedRooms.clear();
    if (region && grouped.has(region)) {
      expandedRegions.add(region);
      const firstRoom = [...grouped.get(region).keys()].sort(collator.compare)[0];
      if (firstRoom) expandedRooms.add(roomKey(region, firstRoom));
    }
    applyFilter();
  }

  function handleTreeClick(event) {
    const detailButton = event.target.closest("[data-tree-action='detail']");
    if (detailButton) {
      event.stopPropagation();
      const row = detailButton.closest("[data-index]");
      if (!row) return;
      const index = Number(row.dataset.index);
      const device = devices[index];
      if (!device) return;
      selectDevice(index, false);
      onDetail?.(device, index);
      return;
    }
    const deviceButton = event.target.closest(".tree-device-main");
    if (deviceButton) {
      const row = deviceButton.closest("[data-index]");
      if (!row) return;
      const index = Number(row.dataset.index);
      const device = devices[index];
      if (!device) return;
      selectDevice(index, false);
      onFocus?.(device, index);
      return;
    }
    const toggle = event.target.closest("[data-tree-toggle]");
    if (!toggle) return;
    const key = toggle.dataset.key;
    if (toggle.dataset.treeToggle === "region") {
      if (expandedRegions.has(key)) expandedRegions.delete(key); else expandedRegions.add(key);
    } else if (expandedRooms.has(key)) expandedRooms.delete(key); else expandedRooms.add(key);
    applyFilter();
  }
  mount.addEventListener("click", handleTreeClick);
  searchResults.addEventListener("click", handleTreeClick);

  mount.addEventListener("keydown", event => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const toggle = event.target.closest("[data-tree-toggle]");
    if (!toggle) return;
    const key = toggle.dataset.key;
    const set = toggle.dataset.treeToggle === "region" ? expandedRegions : expandedRooms;
    if (event.key === "ArrowRight") set.add(key); else set.delete(key);
    event.preventDefault();
    applyFilter();
  });

  searchInput?.addEventListener("input", event => { query = event.target.value || ""; applyFilter(); });

  applyFilter();
  return { applyFilter, revealDevice, selectDevice, collapseAll, setActiveView, getSelected: () => selectedIndex };
}
