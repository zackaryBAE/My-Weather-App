const LS_KEY = {
  api: "weather_api_key",
  units: "weather_units",
  city: "weather_city",
  theme: "weather_theme"
}
const q = (s) => document.querySelector(s)
const el = {
  searchInput: q('#search-input'),
  searchBtn: q('#search-btn'),
  locateBtn: q('#locate-btn'),
  settingsBtn: q('#settings-btn'),
  themeBtn: q('#theme-btn'),
  currentTemp: q('#current-temp'),
  currentCond: q('#current-cond'),
  currentPlace: q('#current-place'),
  currentTime: q('#current-time'),
  currentIcon: q('#current-icon'),
  feels: q('#metric-feels'),
  humidity: q('#metric-humidity'),
  wind: q('#metric-wind'),
  sunrise: q('#metric-sunrise'),
  sunset: q('#metric-sunset'),
  hourly: q('#hourly'),
  daily: q('#daily'),
  modal: q('#settings-modal'),
  modalClose: q('#close-settings'),
  apiKeyInput: q('#api-key-input'),
  unitsSelect: q('#units-select'),
  defaultCityInput: q('#default-city-input'),
  saveSettings: q('#save-settings')
}
let state = {
  apiKey: localStorage.getItem(LS_KEY.api) || "",
  units: localStorage.getItem(LS_KEY.units) || "metric",
  city: localStorage.getItem(LS_KEY.city) || "",
  theme: localStorage.getItem(LS_KEY.theme) || "dark"
}
async function tryLoadSecrets() {
  if (!state.apiKey && typeof window !== 'undefined' && typeof window.WEATHER_API_KEY === 'string' && window.WEATHER_API_KEY.trim()) {
    state.apiKey = window.WEATHER_API_KEY.trim()
    saveSettings()
  }
  if (!state.apiKey) {
    try {
      const r = await fetch('secrets.local.json', { cache: 'no-store' })
      if (r.ok) {
        const j = await r.json()
        if (typeof j.apiKey === 'string' && j.apiKey.trim()) {
          state.apiKey = j.apiKey.trim()
        }
        if (typeof j.units === 'string' && j.units) {
          state.units = j.units
        }
        if (typeof j.city === 'string') {
          state.city = j.city
        }
        saveSettings()
      }
    } catch (e) {}
  }
}
function saveSettings() {
  localStorage.setItem(LS_KEY.api, state.apiKey)
  localStorage.setItem(LS_KEY.units, state.units)
  localStorage.setItem(LS_KEY.city, state.city)
  localStorage.setItem(LS_KEY.theme, state.theme)
}
function setTheme(t) {
  state.theme = t
  document.body.classList.toggle('theme-light', t === 'light')
  localStorage.setItem(LS_KEY.theme, t)
}
function pad(n) { return n < 10 ? '0' + n : '' + n }
function fmtTime(ts, tz) {
  const d = new Date((ts + tz) * 1000)
  const h = d.getUTCHours()
  const m = d.getUTCMinutes()
  return pad(h) + ':' + pad(m)
}
function fmtHour(ts, tz) {
  const d = new Date((ts + tz) * 1000)
  const h = d.getUTCHours()
  const a = h >= 12 ? 'PM' : 'AM'
  const hh = h % 12 === 0 ? 12 : h % 12
  return hh + ' ' + a
}
function fmtDay(ts, tz) {
  const d = new Date((ts + tz) * 1000)
  return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]
}
function fmtTemp(v) {
  return Math.round(v) + (state.units === 'metric' ? '°C' : '°F')
}
function fmtWind(v) {
  return Math.round(v) + (state.units === 'metric' ? ' m/s' : ' mph')
}
function iconUrl(code) {
  return 'https://openweathermap.org/img/wn/' + code + '@2x.png'
}
function themeFromMain(main) {
  const m = (main || '').toLowerCase()
  if (m.includes('rain')) return 'rain'
  if (m.includes('snow')) return 'snow'
  if (m.includes('cloud')) return 'clouds'
  return 'clear'
}
async function fetchJSON(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error('Request failed')
  return r.json()
}
function currentUrlByCity(city) {
  return 'https://api.openweathermap.org/data/2.5/weather?q=' + encodeURIComponent(city) + '&units=' + state.units + '&appid=' + state.apiKey
}
function currentUrlByCoord(lat, lon) {
  return 'https://api.openweathermap.org/data/2.5/weather?lat=' + lat + '&lon=' + lon + '&units=' + state.units + '&appid=' + state.apiKey
}
function forecastUrlByCity(city) {
  return 'https://api.openweathermap.org/data/2.5/forecast?q=' + encodeURIComponent(city) + '&units=' + state.units + '&appid=' + state.apiKey
}
function forecastUrlByCoord(lat, lon) {
  return 'https://api.openweathermap.org/data/2.5/forecast?lat=' + lat + '&lon=' + lon + '&units=' + state.units + '&appid=' + state.apiKey
}
function setThemeByWeather(main) {
  const t = themeFromMain(main)
  document.body.classList.remove('theme-clear','theme-clouds','theme-rain','theme-snow')
  document.body.classList.add('theme-' + t)
}
function renderCurrent(d) {
  el.currentTemp.textContent = fmtTemp(d.main.temp)
  el.currentCond.textContent = d.weather[0].description
  el.currentPlace.textContent = d.name + ', ' + d.sys.country
  el.currentTime.textContent = fmtTime(d.dt, d.timezone)
  el.currentIcon.src = iconUrl(d.weather[0].icon)
  el.feels.textContent = fmtTemp(d.main.feels_like)
  el.humidity.textContent = d.main.humidity + '%'
  el.wind.textContent = fmtWind(d.wind.speed)
  el.sunrise.textContent = fmtTime(d.sys.sunrise, d.timezone)
  el.sunset.textContent = fmtTime(d.sys.sunset, d.timezone)
  setThemeByWeather(d.weather[0].main)
}
function renderHourly(list, tz) {
  const items = list.slice(0, 12).map(x => {
    const t = fmtHour(x.dt, tz)
    const v = fmtTemp(x.main.temp)
    const i = iconUrl(x.weather[0].icon)
    return '<div class="hour"><div class="t">' + t + '</div><img src="' + i + '" alt=""><div class="v">' + v + '</div></div>'
  }).join('')
  el.hourly.innerHTML = items
}
function groupByDay(list, tz) {
  const g = {}
  for (const x of list) {
    const d = new Date((x.dt + tz) * 1000)
    const key = d.getUTCFullYear() + '-' + (d.getUTCMonth()+1) + '-' + d.getUTCDate()
    if (!g[key]) g[key] = []
    g[key].push(x)
  }
  return Object.values(g).slice(0, 5)
}
function daySummary(day, tz) {
  let mid = day[Math.min(4, day.length-1)]
  let min = day[0].main.temp_min
  let max = day[0].main.temp_max
  for (const x of day) {
    if (x.main.temp_min < min) min = x.main.temp_min
    if (x.main.temp_max > max) max = x.main.temp_max
  }
  return { dt: mid.dt, icon: mid.weather[0].icon, min, max }
}
function renderDaily(list, tz) {
  const days = groupByDay(list, tz).map(d => daySummary(d, tz))
  const items = days.map(x => {
    const t = fmtDay(x.dt, tz)
    const i = iconUrl(x.icon)
    return '<div class="day"><div class="t">' + t + '</div><img src="' + i + '" alt=""><div class="v">' + fmtTemp(x.max) + ' / ' + fmtTemp(x.min) + '</div></div>'
  }).join('')
  el.daily.innerHTML = items
}
async function loadByCity(city) {
  const c = await fetchJSON(currentUrlByCity(city))
  renderCurrent(c)
  const f = await fetchJSON(forecastUrlByCity(city))
  renderHourly(f.list, f.city.timezone)
  renderDaily(f.list, f.city.timezone)
  state.city = city
  saveSettings()
}
async function loadByCoord(lat, lon) {
  const c = await fetchJSON(currentUrlByCoord(lat, lon))
  renderCurrent(c)
  const f = await fetchJSON(forecastUrlByCoord(lat, lon))
  renderHourly(f.list, f.city.timezone)
  renderDaily(f.list, f.city.timezone)
  state.city = f.city.name
  saveSettings()
}
function openSettings() {
  el.apiKeyInput.value = state.apiKey
  el.unitsSelect.value = state.units
  el.defaultCityInput.value = state.city
  el.modal.hidden = false
  el.modal.style.display = 'grid'
}
function closeSettings() {
  el.modal.hidden = true
  el.modal.style.display = 'none'
}
function initEvents() {
  el.searchBtn.addEventListener('click', () => {
    const v = el.searchInput.value.trim()
    if (!v) return
    loadByCity(v).catch(() => {})
  })
  el.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.searchBtn.click()
  })
  el.locateBtn.addEventListener('click', () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(p => {
      loadByCoord(p.coords.latitude, p.coords.longitude).catch(() => {})
    })
  })
  el.settingsBtn.addEventListener('click', openSettings)
  el.modalClose.addEventListener('click', closeSettings)
  el.modal.addEventListener('click', (e) => {
    if (e.target === el.modal) closeSettings()
  })
  el.saveSettings.addEventListener('click', () => {
    state.apiKey = el.apiKeyInput.value.trim()
    state.units = el.unitsSelect.value
    state.city = el.defaultCityInput.value.trim()
    saveSettings()
    closeSettings()
    if (state.apiKey && state.city) loadByCity(state.city).catch(() => {})
  })
  el.themeBtn.addEventListener('click', () => {
    setTheme(state.theme === 'light' ? 'dark' : 'light')
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.modal.hidden) closeSettings()
  })
}
async function bootstrap() {
  setTheme(state.theme)
  initEvents()
  const urlKey = new URLSearchParams(location.search).get('key')
  if (urlKey && !state.apiKey) { state.apiKey = urlKey; saveSettings() }
  await tryLoadSecrets()
  if (!state.apiKey) openSettings()
  if (state.apiKey) {
    if (state.city) { loadByCity(state.city).catch(() => {}) }
    else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(p => {
        loadByCoord(p.coords.latitude, p.coords.longitude).catch(() => {})
      }, () => { loadByCity('San Francisco').catch(() => {}) })
    } else {
      loadByCity('San Francisco').catch(() => {})
    }
  }
}
bootstrap()
