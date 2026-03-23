const API_KEY = "57334baecf40f418e84a4afb0d7946c7";
let currentUnit = "metric";
let lastCityName = null;
let compareData = [];

function weatherIcon(id) {
  if (id >= 200 && id < 300) return "⛈️";
  if (id >= 300 && id < 400) return "🌦️";
  if (id >= 500 && id < 600) return "🌧️";
  if (id >= 600 && id < 700) return "❄️";
  if (id >= 700 && id < 800) return "🌫️";
  if (id === 800) return "☀️";
  if (id === 801) return "🌤️";
  if (id === 802) return "⛅";
  if (id >= 803) return "☁️";
  return "🌡️";
}

async function getWeather(city) {
  const res = await fetch(
    `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${currentUnit}`,
  );
  if (!res.ok) throw new Error("City not found");
  return res.json();
}

function renderWeather(d) {
  const unitSym = currentUnit === "metric" ? "°C" : "°F";
  const speedUnit = currentUnit === "metric" ? "m/s" : "mph";
  const icon = weatherIcon(d.weather[0].id);
  const sunrise = new Date(d.sys.sunrise * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const sunset = new Date(d.sys.sunset * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  document.getElementById("placeholder").style.display = "none";
  const box = document.getElementById("weatherContent");
  box.style.display = "block";
  box.innerHTML = `
            <div class="weather-hero">
                <div class="weather-icon">${icon}</div>
                <div>
                    <div class="weather-city">${d.name}, ${d.sys.country}</div>
                    <div class="weather-desc">${d.weather[0].description}</div>
                </div>
                <div class="weather-temp">${Math.round(d.main.temp)}${unitSym}</div>
            </div>
            <div class="weather-grid">
                <div class="w-stat"><div class="label">Humidity</div><div class="val">💧 ${d.main.humidity}%</div></div>
                <div class="w-stat"><div class="label">Wind Speed</div><div class="val">💨 ${d.wind.speed} ${speedUnit}</div></div>
                <div class="w-stat"><div class="label">Feels Like</div><div class="val">🌡 ${Math.round(d.main.feels_like)}${unitSym}</div></div>
                <div class="w-stat"><div class="label">Pressure</div><div class="val">📊 ${d.main.pressure} hPa</div></div>
                <div class="w-stat"><div class="label">Sunrise</div><div class="val">🌅 ${sunrise}</div></div>
                <div class="w-stat"><div class="label">Sunset</div><div class="val">🌇 ${sunset}</div></div>
            </div>`;
}

function showLoader() {
  document.getElementById("placeholder").style.display = "none";
  const box = document.getElementById("weatherContent");
  box.style.display = "block";
  box.innerHTML = `<div class="loader"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>`;
}

async function search(city) {
  showLoader();
  try {
    const data = await getWeather(city);
    lastCityName = data.name;
    renderWeather(data);
    saveHistory(data.name, data.sys.country);
  } catch (e) {
    document.getElementById("weatherContent").innerHTML =
      `<div class="error-msg">❌ ${e.message}</div>`;
  }
}

/* ---- HISTORY (localStorage) ---- */
function saveHistory(city, country) {
  let hist = JSON.parse(localStorage.getItem("wx_history") || "[]");
  hist = hist.filter((h) => h.city.toLowerCase() !== city.toLowerCase());
  hist.unshift({ city, country, time: Date.now() });
  if (hist.length > 10) hist = hist.slice(0, 10);
  localStorage.setItem("wx_history", JSON.stringify(hist));
  renderHistory();
}

function renderHistory() {
  const hist = JSON.parse(localStorage.getItem("wx_history") || "[]");
  const box = document.getElementById("historyList");
  if (!hist.length) {
    box.innerHTML = `<div class="no-history">No searches yet</div>`;
    return;
  }
  box.innerHTML = hist
    .map((h, i) => {
      const mins = Math.round((Date.now() - h.time) / 60000);
      const timeStr =
        mins < 1
          ? "just now"
          : mins < 60
            ? `${mins}m ago`
            : `${Math.round(mins / 60)}h ago`;
      return `<div class="history-item" style="animation-delay:${i * 0.04}s" data-city="${h.city}">
                <div>
                    <div class="city-name">${h.city}, ${h.country}</div>
                    <div class="time">${timeStr}</div>
                </div>
                <button class="del-btn" data-city="${h.city}" title="Remove">×</button>
            </div>`;
    })
    .join("");

  box.querySelectorAll(".history-item").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.classList.contains("del-btn")) return;
      search(el.dataset.city);
    });
  });
  box.querySelectorAll(".del-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      removeHistory(btn.dataset.city);
    });
  });
}

function removeHistory(city) {
  let hist = JSON.parse(localStorage.getItem("wx_history") || "[]");
  hist = hist.filter((h) => h.city.toLowerCase() !== city.toLowerCase());
  localStorage.setItem("wx_history", JSON.stringify(hist));
  renderHistory();
}

document.getElementById("clearAll").addEventListener("click", () => {
  localStorage.removeItem("wx_history");
  renderHistory();
});

/* ---- UNIT TOGGLE ---- */
document.querySelectorAll(".unit-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    document
      .querySelectorAll(".unit-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentUnit = btn.dataset.unit;
    if (lastCityName) {
      showLoader();
      try {
        const data = await getWeather(lastCityName);
        renderWeather(data);
      } catch {}
    }
    if (compareData.length) {
      const newCompare = [];
      for (const d of compareData) {
        try {
          const fresh = await getWeather(d.name);
          newCompare.push(fresh);
        } catch {}
      }
      compareData = newCompare;
      renderCompare();
    }
  });
});

/* ---- COMPARE ---- */
async function addCompare(city) {
  if (compareData.find((c) => c.name.toLowerCase() === city.toLowerCase()))
    return;
  try {
    const data = await getWeather(city);
    compareData.push(data);
    renderCompare();
  } catch {
    alert("City not found: " + city);
  }
}

function renderCompare() {
  const grid = document.getElementById("compareGrid");
  if (!compareData.length) {
    grid.innerHTML = "";
    return;
  }
  const unitSym = currentUnit === "metric" ? "°C" : "°F";
  grid.innerHTML = compareData
    .map(
      (d, i) => `
            <div class="compare-card">
                <button class="remove-compare" data-i="${i}">×</button>
                <div class="cc-icon">${weatherIcon(d.weather[0].id)}</div>
                <div class="cc-city">${d.name}</div>
                <div class="cc-temp">${Math.round(d.main.temp)}${unitSym}</div>
                <div class="cc-desc">${d.weather[0].description}</div>
            </div>`,
    )
    .join("");
  grid.querySelectorAll(".remove-compare").forEach((btn) => {
    btn.addEventListener("click", () => {
      compareData.splice(+btn.dataset.i, 1);
      renderCompare();
    });
  });
}

document.getElementById("compareBtn").addEventListener("click", () => {
  const city = document.getElementById("compareInput").value.trim();
  if (city) {
    addCompare(city);
    document.getElementById("compareInput").value = "";
  }
});
document.getElementById("compareInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("compareBtn").click();
});

/* ---- SEARCH EVENTS ---- */
document.getElementById("searchBtn").addEventListener("click", () => {
  const city = document.getElementById("cityInput").value.trim();
  if (city) search(city);
});
document.getElementById("cityInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("searchBtn").click();
});

/* ---- INIT ---- */
renderHistory();
