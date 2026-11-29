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

  const refs = { regions: new Map(), rooms: new Map(), devices: [] };
  const expandedRegions = new Set();
  const expandedRooms = new Set();
  let query = "";
  let selectedIndex = -1;

  function makeToggle(kind, key, label, expanded) {
    const button = element("button", "tree-toggle", expanded ? "−" : "+");
    button.type = "button";
    button.dataset.treeToggle = kind;
    button.dataset.key = key;
    button.setAttribute("aria-expanded", String(expanded));
    button.setAttribute("aria-label", `${expanded ? "收起" : "展开"}${label}`);
    return button;
  }

  function makeDeviceRow(ref) {
    const { device, index } = ref;
    const name = device.info.title || "智能设备";
    const row = element("div", "tree-row tree-row--device tree-device");
    row.dataset.index = String(index);
    row.dataset.pointId = device.pointId;
    const main = element("button", "tree-device-main");
    main.type = "button";
    main.setAttribute("aria-label", `定位 ${name}`);
    main.append(
      element("span", "tree-dot"),
      element("span", "tree-device-name", name),
      element("span", "tree-device-code", device.pointId)
    );
    const detail = element("button", "tree-detail-btn", "详情");
    detail.type = "button";
    detail.dataset.treeAction = "detail";
    detail.setAttribute("aria-label", `查看 ${name} 的详情`);
    row.append(main, detail);
    return row;
  }

  const empty = element("div", "tree-empty", emptyText || "没有匹配的设备");
  empty.hidden = true;

  const regionKeys = [...grouped.keys()].sort((a, b) => regionOrder(a) - regionOrder(b) || collator.compare(a, b));
  regionKeys.forEach(region => {
    const rooms = [...grouped.get(region).keys()].sort(collator.compare);
    const total = rooms.reduce((sum, room) => sum + grouped.get(region).get(room).length, 0);

    const regionRow = element("div", "tree-row tree-row--region");
    regionRow.dataset.key = region;
    const regionToggle = makeToggle("region", region, region, false);
    regionRow.append(regionToggle, element("span", "tree-label", region), element("span", "tree-count", String(total)));
    mount.append(regionRow);

    const regionRef = { row: regionRow, toggle: regionToggle, label: region, total, rooms: [] };
    refs.regions.set(region, regionRef);

    rooms.forEach(room => {
      const key = roomKey(region, room);
      const items = grouped.get(region).get(room).slice().sort((a, b) => collator.compare(a.device.pointId, b.device.pointId));

      const roomRow = element("div", "tree-row tree-row--room");
      roomRow.dataset.key = key;
      roomRow.dataset.region = region;
      const roomToggle = makeToggle("room", key, room, false);
      roomRow.append(roomToggle, element("span", "tree-label", room), element("span", "tree-count", String(items.length)));
      mount.append(roomRow);

      const roomRef = { key, region, label: room, row: roomRow, toggle: roomToggle, items, total: items.length };
      refs.rooms.set(key, roomRef);
      regionRef.rooms.push(roomRef);

      items.forEach(({ device, index }) => {
        const row = makeDeviceRow({ device, index });
        row.dataset.region = region;
        row.dataset.room = key;
        mount.append(row);
        refs.devices[index] = {
          index, row, device, region, room: key,
          searchText: norm(`${device.pointId} ${device.info.title} ${device.location} ${device.areaPath.join(" ")} ${CODE_ALIASES[device.code] || ""}`),
        };
      });
    });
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
    const matched = refs.devices.filter(ref => ref && ref.searchText.includes(q));
    if (!matched.length) return;
    searchResults.append(element("div", "search-result-title", `搜索结果 · ${matched.length} 件`));
    matched.forEach(ref => {
      const row = makeDeviceRow(ref);
      row.classList.add("search-result");
      searchResults.append(row);
    });
    syncSelectedRows();
  }

  function setToggleState(button, label, expanded) {
    if (!button) return;
    button.textContent = expanded ? "−" : "+";
    button.setAttribute("aria-expanded", String(expanded));
    button.setAttribute("aria-label", `${expanded ? "收起" : "展开"}${label}`);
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
      const regionOpen = expandedRegions.has(region);
      regionRef.row.hidden = false;
      setToggleState(regionRef.toggle, regionRef.label, regionOpen);
      anyResults = true;
      regionRef.rooms.forEach(roomRef => {
        const roomOpen = regionOpen && expandedRooms.has(roomRef.key);
        roomRef.row.hidden = !regionOpen;
        setToggleState(roomRef.toggle, roomRef.label, roomOpen);
        roomRef.items.forEach(({ index }) => {
          const ref = refs.devices[index];
          if (ref) ref.row.hidden = !roomOpen;
        });
      });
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
    const ref = refs.devices[index];
    if (scroll && ref) ref.row.scrollIntoView({ block: "nearest" });
  }

  function collapseAll() {
    expandedRegions.clear();
    expandedRooms.clear();
    applyFilter();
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
