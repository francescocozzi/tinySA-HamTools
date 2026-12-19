/*
 * Simple screens for radio amateurs, drawn full screen over the classic
 * tinySA user interface: a list menu at power-on and the transmitter check.
 * "Full instrument" in the list gives the classic screens back, and the
 * first item of the classic menu comes back here.
 *
 * Included at the end of ui.c: it uses the static helpers of the classic UI
 * (btn_check, touch_check, touch_position, ...). Licence: GPL v3, as the
 * rest of the tinySA firmware.
 */
#ifdef __APP__

// app_lang.h is included by ui.c before menu_top

enum { APP_MENU, APP_TX, APP_FIND, APP_GEN, APP_BAND };
static uint8_t app_page;
static uint8_t app_sel;
static uint8_t app_band = 7;            // 20m

// Bands for "find signal" and "band spectrum": IARU Region 1 limits
typedef struct { char name[6]; uint32_t lo, hi; } app_band_t;
static const app_band_t app_bands[] = {
  {"LOW",    100000, 350000000}, {"HIGH", 240000000, 960000000},
  {"160m",  1810000,   2000000}, {"80m",    3500000,   3800000},
  {"60m",   5351500,   5366500}, {"40m",    7000000,   7200000},
  {"30m",  10100000,  10150000}, {"20m",   14000000,  14350000},
  {"17m",  18068000,  18168000}, {"15m",   21000000,  21450000},
  {"12m",  24890000,  24990000}, {"10m",   28000000,  29700000},
  {"6m",   50000000,  52000000}, {"4m",    70000000,  70500000},
  {"2m",  144000000, 146000000}, {"70cm", 430000000, 440000000},
};
#define BAND_COUNT  (int)(sizeof(app_bands) / sizeof(app_bands[0]))
#define LOW_MAX     350000000           // the LOW input and output end here; HIGH above

#define BAR_H      18
#define KEY_Y      (LCD_HEIGHT - 26)
#define KEY_H      26
#define ROW_Y0     (BAR_H + 6)
#define ROW_H      30

// ---- themes ----------------------------------------------------------------------
// The classic tinySA keeps its colours in config.lcd_palette, saved with the
// rest of the settings: a theme writes a whole palette there. Dark is the
// stock palette. Day (white, for the sun) and Night (all red) use only
// white, very dark tones and pure colours: on these TN panels mid and
// near-white tones change a lot with the viewing angle (seen on the NanoVNA
// V2 Plus4). The classic menus keep their light grey in Day.
static const uint16_t app_pal_dark[MAX_PALETTE] = LCD_DEFAULT_PALETTE;
static const uint16_t app_pal[2][LCD_M_DEFAULT + 1] = {
  { // day
    [LCD_BG_COLOR] = RGB565(255,255,255), [LCD_FG_COLOR] = RGB565(0,0,0),
    [LCD_GRID_COLOR] = RGB565(160,160,160), [LCD_MENU_COLOR] = RGB565(230,230,230),
    [LCD_MENU_TEXT_COLOR] = RGB565(0,0,0), [LCD_MENU_ACTIVE_COLOR] = RGB565(210,210,210),
    [LCD_TRACE_1_COLOR] = RGB565(10,10,60), [LCD_TRACE_2_COLOR] = RGB565(0,30,0),
    [LCD_TRACE_3_COLOR] = RGB565(100,0,0), [LCD_TRACE_4_COLOR] = RGB565(80,0,80),
    [LCD_NORMAL_BAT_COLOR] = RGB565(0,30,0), [LCD_LOW_BAT_COLOR] = RGB565(255,0,0),
    [LCD_TRIGGER_COLOR] = RGB565(0,0,255), [LCD_RISE_EDGE_COLOR] = RGB565(255,255,255),
    [LCD_FALLEN_EDGE_COLOR] = RGB565(100,100,100), [LCD_SWEEP_LINE_COLOR] = RGB565(0,0,255),
    [LCD_BW_TEXT_COLOR] = RGB565(30,30,30), [LCD_INPUT_TEXT_COLOR] = RGB565(0,0,0),
    [LCD_INPUT_BG_COLOR] = RGB565(255,255,255), [LCD_BRIGHT_COLOR_BLUE] = RGB565(0,0,255),
    [LCD_BRIGHT_COLOR_RED] = RGB565(200,0,0), [LCD_BRIGHT_COLOR_GREEN] = RGB565(0,30,0),
    [LCD_DARK_GREY] = RGB565(140,140,140), [LCD_LIGHT_GREY] = RGB565(60,60,60),
    [LCD_HAM_COLOR] = RGB565(235,235,235), [LCD_GRID_VALUE_COLOR] = RGB565(30,30,30),
    [LCD_M_REFERENCE] = RGB565(0,0,0), [LCD_M_DELTA] = RGB565(0,30,0),
    [LCD_M_NOISE] = RGB565(0,0,200), [LCD_M_DEFAULT] = RGB565(10,10,60),
  },
  { // night
    [LCD_BG_COLOR] = RGB565(0,0,0), [LCD_FG_COLOR] = RGB565(210,0,0),
    [LCD_GRID_COLOR] = RGB565(120,0,0), [LCD_MENU_COLOR] = RGB565(50,0,0),
    [LCD_MENU_TEXT_COLOR] = RGB565(255,0,0), [LCD_MENU_ACTIVE_COLOR] = RGB565(110,0,0),
    [LCD_TRACE_1_COLOR] = RGB565(255,0,0), [LCD_TRACE_2_COLOR] = RGB565(160,0,0),
    [LCD_TRACE_3_COLOR] = RGB565(200,0,0), [LCD_TRACE_4_COLOR] = RGB565(120,0,0),
    [LCD_NORMAL_BAT_COLOR] = RGB565(160,0,0), [LCD_LOW_BAT_COLOR] = RGB565(255,0,0),
    [LCD_TRIGGER_COLOR] = RGB565(120,0,0), [LCD_RISE_EDGE_COLOR] = RGB565(110,0,0),
    [LCD_FALLEN_EDGE_COLOR] = RGB565(30,0,0), [LCD_SWEEP_LINE_COLOR] = RGB565(160,0,0),
    [LCD_BW_TEXT_COLOR] = RGB565(160,0,0), [LCD_INPUT_TEXT_COLOR] = RGB565(255,0,0),
    [LCD_INPUT_BG_COLOR] = RGB565(0,0,0), [LCD_BRIGHT_COLOR_BLUE] = RGB565(120,0,0),
    [LCD_BRIGHT_COLOR_RED] = RGB565(255,0,0), [LCD_BRIGHT_COLOR_GREEN] = RGB565(255,0,0),
    [LCD_DARK_GREY] = RGB565(40,0,0), [LCD_LIGHT_GREY] = RGB565(120,0,0),
    [LCD_HAM_COLOR] = RGB565(30,0,0), [LCD_GRID_VALUE_COLOR] = RGB565(160,0,0),
    [LCD_M_REFERENCE] = RGB565(255,0,0), [LCD_M_DELTA] = RGB565(200,0,0),
    [LCD_M_NOISE] = RGB565(160,0,0), [LCD_M_DEFAULT] = RGB565(255,0,0),
  },
};
static const char *const theme_names[3] = { T_THEME_DARK, T_THEME_DAY, T_THEME_NIGHT };

// The theme in use, read back from the palette: 0 dark, 1 day, 2 night.
static int app_theme(void)
{
  for (int t = 0; t < 2; t++)
    if (config.lcd_palette[LCD_BG_COLOR] == app_pal[t][LCD_BG_COLOR] &&
        config.lcd_palette[LCD_FG_COLOR] == app_pal[t][LCD_FG_COLOR]) return t + 1;
  return 0;
}

static void app_set_theme(int t)
{
  memcpy(config.lcd_palette, app_pal_dark, sizeof(config.lcd_palette));
  if (t) memcpy(config.lcd_palette, app_pal[t - 1], sizeof(app_pal[0]));
  config_save();
}

// Top bar and keys: grey in Dark and Night; in Day the page colour with an
// outline, as a light grey is not light on these panels at every angle.
#define APP_CHROME  (app_theme() == 1 ? LCD_BG_COLOR : LCD_DARK_GREY)

// ---- drawing helpers ---------------------------------------------------------
static void app_colors(uint16_t fg, uint16_t bg)
{
  ili9341_set_foreground(fg);
  ili9341_set_background(bg);
}

static void app_box(int x, int y, int w, int h, uint16_t bg)
{
  ili9341_set_background(bg);
  ili9341_fill(x, y, w, h);
}

static int app_text_width(const char *s)       // 7x11 bold font
{
  int w = 0;
  while (*s) w += bFONT_GET_WIDTH((uint8_t)*s++);
  return w;
}

static void app_bar(const char *title, const char *right)
{
  uint16_t ch = APP_CHROME;
  app_box(0, 0, LCD_WIDTH, BAR_H, ch);
  if (ch == LCD_BG_COLOR) app_box(0, BAR_H - 1, LCD_WIDTH, 1, LCD_FG_COLOR);
  app_colors(LCD_TRACE_1_COLOR, ch);
  lcd_set_font(FONT_NORMAL);
  lcd_printf(4, 4, "%s", title);
  if (right) {
    app_colors(LCD_FG_COLOR, ch);
    lcd_printf(LCD_WIDTH - 4 - app_text_width(right), 4, "%s", right);
  }
}

// n keys across the bottom; an empty label leaves the place empty
static void app_keys(const char *const *labels, int n)
{
  int w = LCD_WIDTH / n;
  for (int i = 0; i < n; i++) {
    app_box(i * w, KEY_Y, w, KEY_H, LCD_BG_COLOR);
    if (!labels[i][0]) continue;
    uint16_t ch = APP_CHROME;
    if (ch == LCD_BG_COLOR) app_box(i * w + 2, KEY_Y + 2, w - 4, KEY_H - 2, LCD_FG_COLOR);
    app_box(i * w + 3, KEY_Y + 3, w - 6, KEY_H - 4, ch);
    app_colors(LCD_TRACE_1_COLOR, ch);
    lcd_printf(i * w + (w - app_text_width(labels[i])) / 2, KEY_Y + 9, "%s", labels[i]);
  }
}

static int app_key_at(int x, int y, int n)
{
  return y >= KEY_Y ? x * n / LCD_WIDTH : -1;
}

// ---- the list menu ----------------------------------------------------------------
static const char *const menu_items[] = { T_TX_CHECK, T_FIND, T_GENERATOR, T_BAND_SPECTRUM, T_THEME, T_FULL_INSTRUMENT };
#define MENU_THEME  4
#define MENU_COUNT  (int)(sizeof(menu_items) / sizeof(menu_items[0]))

static void menu_row(int i)
{
  int y = ROW_Y0 + i * ROW_H;
  uint16_t bg = i == app_sel ? APP_CHROME : LCD_BG_COLOR;
  app_box(0, y, LCD_WIDTH, ROW_H - 2, bg);
  if (i == app_sel) app_box(0, y, 4, ROW_H - 2, LCD_TRACE_1_COLOR);
  app_colors(i == app_sel ? LCD_TRACE_1_COLOR : LCD_FG_COLOR, bg);
  ili9341_drawstring_10x14(menu_items[i], 14, y + 7);
  if (i == MENU_THEME) {
    const char *v = theme_names[app_theme()];
    lcd_set_font(FONT_NORMAL);
    lcd_printf(LCD_WIDTH - 6 - app_text_width(v), y + 9, "%s", v);
  }
}

static void menu_draw(void)
{
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  app_bar(T_MAIN_MENU, NULL);
  for (int i = 0; i < MENU_COUNT; i++) menu_row(i);
  static const char *const keys[] = { T_KEY_UP, T_KEY_DOWN, T_KEY_OPEN };
  app_keys(keys, 3);
}

static void tx_open(uint8_t page);
static void gen_open(void);
static void band_open(void);

static void app_classic(void)           // give the classic tinySA screen back
{
  ui_mode = UI_NORMAL;
  area_width  = AREA_WIDTH_NORMAL;
  area_height = AREA_HEIGHT_NORMAL;
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  redraw_frame();
  request_to_redraw_grid();
  redraw_request |= REDRAW_AREA | REDRAW_FREQUENCY | REDRAW_CAL_STATUS | REDRAW_BATTERY;
}

static void menu_open_item(int i)
{
  switch (i) {
  case 0: tx_open(APP_TX); break;
  case 1: tx_open(APP_FIND); break;
  case 2: gen_open(); break;
  case 3: band_open(); break;
  case MENU_THEME: app_set_theme((app_theme() + 1) % 3); menu_draw(); break;
  default: app_classic(); break;
  }
}

static void menu_select(int i)
{
  int old = app_sel;
  app_sel = (i + MENU_COUNT) % MENU_COUNT;
  menu_row(old);
  menu_row(app_sel);
}

void app_open_menu(void)
{
  ui_mode = UI_APP;
  // the attenuator of the transmitter check is an external gain: it must not
  // stay on the classic screen
  if (app_page == APP_TX || app_page == APP_FIND) set_external_gain(0);
  app_page = APP_MENU;
  if (setting.mode == M_GENLOW) set_mode(M_LOW);    // the generator stops here
  menu_draw();
}

// ---- transmitter check --------------------------------------------------------------
// The carrier is found in a wide sweep of the LOW input (1-350 MHz), measured
// again in three narrower sweeps (4 MHz, 200 kHz for the level, 20 kHz for the frequency), then each harmonic in a narrow sweep of its
// own. The levels include the external attenuator (external gain = -att), so
// they are the levels of the transmitter.
#define TX_WIDE_START   1000000
#define TX_WIDE_STOP    350000000
#define TX_HARM_MAX     5
#define TX_LIMIT_DBC    (-40)           // colour threshold, a reference only
#define TX_NO_CARRIER   (-70)           // dBm at the input of the tinySA
#define TX_INPUT_HIGH   (-10)           // above it the tinySA adds harmonics of its own
#define TX_INPUT_DANGER  0
#define FIND_MIN        (-90)           // dBm at the input: weaker is noise for "find signal"

enum { ST_WIDE, ST_ZOOM1, ST_ZOOM2, ST_ZOOM3, ST_HARM };
static uint8_t  tx_state, tx_harm;      // tx_harm: 2..TX_HARM_MAX while in ST_HARM
static int8_t   tx_att = 40;            // dB of the external attenuator
static bool     tx_have;                // a carrier was found
static freq_t   tx_freq, tx_spur_freq;
static float    tx_dbm, tx_spur_dbm;
static float    tx_harm_dbm[TX_HARM_MAX - 1];
static uint8_t  tx_harm_ok;             // bit n-2: harmonic n measured
static freq_t   tx_lo, tx_hi;           // range of the wide sweep
#define IS_FIND     (app_page == APP_FIND)

static void tx_range(freq_t start, freq_t stop)
{
  set_sweep_frequency(ST_START, start);
  set_sweep_frequency(ST_STOP, stop);
}

static void tx_center(freq_t f, freq_t span)
{
  tx_range(f > span / 2 ? f - span / 2 : 0, f + span / 2);
}

// strongest point; below 3 MHz only when the sweep starts there on purpose
// (the LO feedthrough of the wide LOW sweep would win otherwise)
static int tx_peak(void)
{
  int best = -1;
  bool skip = tx_state == ST_WIDE && tx_lo < 1500000;
  for (int i = 0; i < sweep_points; i++) {
    if (skip && getFrequency(i) < 3000000) continue;
    if (best < 0 || actual_t[i] > actual_t[best]) best = i;
  }
  return best < 0 ? 0 : best;
}

// Centre of the carrier: the middle between the two sides of the filter, 10 dB
// below the top. The top is flat over about 2 kHz, so the highest point
// wanders; the sides are steep and give the centre to a few Hz.
static freq_t tx_center_freq(int p)
{
  float t = actual_t[p] - 10.f;
  int a = p, b = p;
  while (a > 0 && actual_t[a] > t) a--;
  while (b < sweep_points - 1 && actual_t[b] > t) b++;
  if (actual_t[a] > t || actual_t[b] > t) return getFrequency(p);
  float fa = a + (t - actual_t[a]) / (actual_t[a + 1] - actual_t[a]);
  float fb = (b - 1) + (actual_t[b - 1] - t) / (actual_t[b - 1] - actual_t[b]);
  float step = (float)(getFrequency(1) - getFrequency(0));
  return getFrequency(0) + (freq_t)((fa + fb) * 0.5f * step + 0.5f);
}

static void fmt_mhz(char *buf, int len, freq_t f)
{
  plot_printf(buf, len, "%d.%06d", (int)(f / 1000000), (int)(f % 1000000));
}

// MHz without trailing zeros, to 100 Hz: 14.35, 5.3515, 0.1
static void fmt_mhz_short(char *buf, int len, freq_t f)
{
  int n = plot_printf(buf, len, "%d.%04d", (int)(f / 1000000), (int)(f % 1000000 / 100));
  while (n > 0 && buf[n - 1] == '0' && buf[n - 2] != '.') buf[--n] = 0;
}

static void tx_draw_bar(void)
{
  char r[24];
  if (IS_FIND) plot_printf(r, sizeof r, "%s  " T_ATT_FMT, app_bands[app_band].name, tx_att);
  else         plot_printf(r, sizeof r, T_ATT_FMT, tx_att);
  app_bar(IS_FIND ? T_FIND_TITLE : T_TX_TITLE, r);
}

static void tx_draw(void)
{
  char buf[40], f[16];
  int y = BAR_H + 4;
  app_box(0, BAR_H, LCD_WIDTH, KEY_Y - BAR_H, LCD_BG_COLOR);
  if (!tx_have && IS_FIND) {
    app_colors(LCD_FG_COLOR, LCD_BG_COLOR);
    ili9341_drawstring_10x14(T_NO_SIGNAL, 8, y + 20);
    app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
    lcd_printf(8, y + 46, T_NO_SIGNAL_HELP1, FIND_MIN);
    lcd_printf(8, y + 60, T_NO_SIGNAL_HELP2);
    lcd_printf(8, y + 82, T_FIND_HELP);
    return;
  }
  if (!tx_have) {
    app_colors(LCD_FG_COLOR, LCD_BG_COLOR);
    ili9341_drawstring_10x14(T_NO_CARRIER, 8, y + 20);
    app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
    lcd_printf(8, y + 46, T_NO_CARRIER_HELP1);
    lcd_printf(8, y + 60, T_NO_CARRIER_HELP2);
    lcd_printf(8, y + 74, T_NO_CARRIER_HELP3);
    lcd_printf(8, y + 96, T_NO_CARRIER_HELP4);
    return;
  }
  // carrier: frequency, power, level at the input of the tinySA
  fmt_mhz(f, sizeof f, tx_freq);
  app_colors(LCD_FG_COLOR, LCD_BG_COLOR);
  int x = ili9341_drawstring_size(f, 8, y, 2, LCD_WIDTH);
  app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
  lcd_printf(x + 4, y + 16, "MHz");
  float w = expf((tx_dbm - 30.f) * 0.2302585f);   // 10^(dBW/10): expf is linked already, powf is not
  if (w >= 1.f) plot_printf(buf, sizeof buf, "%+.1f dBm  %.1f W", tx_dbm, w);
  else if (w >= 0.001f) plot_printf(buf, sizeof buf, "%+.1f dBm  %d mW", tx_dbm, (int)(w * 1000.f + 0.5f));
  else          plot_printf(buf, sizeof buf, "%+.1f dBm  %.1f uW", tx_dbm, w * 1e6f);   // no micro sign in the font
  app_colors(LCD_TRACE_1_COLOR, LCD_BG_COLOR);
  ili9341_drawstring_10x14(buf, 8, y + 32);
  float in = tx_dbm - tx_att;
  plot_printf(buf, sizeof buf, T_INPUT_FMT, in);
  uint16_t c = in > TX_INPUT_DANGER ? LCD_BRIGHT_COLOR_RED :
               in > TX_INPUT_HIGH   ? LCD_TRACE_1_COLOR : LCD_GRID_COLOR;
  app_colors(c, LCD_BG_COLOR);
  lcd_printf(8, y + 52, "%s%s", buf, in > TX_INPUT_HIGH ? T_INPUT_HIGH : "");
  if (IS_FIND) {
    const app_band_t *b = &app_bands[app_band];
    app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
    char lo[12], hi[12];
    fmt_mhz_short(lo, sizeof lo, b->lo);
    fmt_mhz_short(hi, sizeof hi, b->hi);
    lcd_printf(8, y + 76, T_FIND_RANGE, b->name, lo, hi);
    lcd_printf(8, y + 98, T_FIND_HELP);
    return;
  }
  // harmonics
  y += 70;
  for (int n = 2; n <= TX_HARM_MAX; n++, y += 15) {
    freq_t hf = tx_freq * n;
    app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
    lcd_printf(8, y, T_HARM_FMT, n);
    fmt_mhz(f, sizeof f, hf);
    f[strlen(f) - 3] = 0;               // kHz is enough
    lcd_printf(96, y, "%s", f);
    if (hf > TX_WIDE_STOP) {
      lcd_printf(196, y, T_OVER_RANGE);
    } else if (tx_harm_ok & (1 << (n - 2))) {
      float dbc = tx_harm_dbm[n - 2] - tx_dbm;
      app_colors(dbc <= TX_LIMIT_DBC ? LCD_BRIGHT_COLOR_GREEN : LCD_BRIGHT_COLOR_RED, LCD_BG_COLOR);
      lcd_printf(196, y, "%d dBc", (int)(dbc - 0.5f));
    } else {
      lcd_printf(196, y, "...");
    }
  }
  // strongest other signal of the wide sweep
  app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
  lcd_printf(8, y + 4, T_SPUR);
  float dbc = tx_spur_dbm - tx_dbm;
  fmt_mhz(f, sizeof f, tx_spur_freq);
  f[strlen(f) - 3] = 0;
  app_colors(dbc <= TX_LIMIT_DBC ? LCD_BRIGHT_COLOR_GREEN : LCD_BRIGHT_COLOR_RED, LCD_BG_COLOR);
  lcd_printf(196, y + 4, "%d dBc", (int)(dbc - 0.5f));
  app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
  lcd_printf(96, y + 4, "%s", f);
  lcd_printf(8, y + 22, T_LIMIT_NOTE, TX_LIMIT_DBC);
}

static void tx_status(const char *s)
{
  app_box(0, KEY_Y - 12, LCD_WIDTH, 11, LCD_BG_COLOR);
  app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
  lcd_set_font(FONT_SMALL);
  lcd_printf(LCD_WIDTH - 4 - 5 * (int)strlen(s), KEY_Y - 10, "%s", s);
  lcd_set_font(FONT_NORMAL);
}

static void tx_start_wide(void)
{
  tx_state = ST_WIDE;
  tx_range(tx_lo, tx_hi);
  tx_status(T_SEARCHING);
}

static void tx_set_att(int a)
{
  if (a < 0) a = 0;
  if (a > 70) a = 70;
  tx_att = a;
  set_external_gain(-tx_att);
  tx_draw_bar();
  tx_draw();
}

static void app_input(freq_t hi)        // LOW input up to 350 MHz, HIGH above
{
  int m = hi > LOW_MAX ? M_HIGH : M_LOW;
  if (setting.mode != m) set_mode(m);
  set_RBW(0);                           // auto
}

static void find_keys(void)
{
  static const char *const keys[] = { T_KEY_BAND_DOWN, T_KEY_BAND_UP, T_KEY_ATT, T_KEY_MENU };
  app_keys(keys, 4);
}

static void tx_open(uint8_t page)
{
  app_page = page;
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  if (IS_FIND) {
    tx_lo = app_bands[app_band].lo;
    tx_hi = app_bands[app_band].hi;
  } else {
    tx_lo = TX_WIDE_START;
    tx_hi = TX_WIDE_STOP;
  }
  app_input(tx_hi);
  set_external_gain(-tx_att);
  tx_have = false;
  tx_harm_ok = 0;
  tx_draw_bar();
  tx_draw();
  if (IS_FIND) find_keys();
  else {
    static const char *const keys[] = { T_KEY_ATT_DOWN, T_KEY_ATT_UP, T_KEY_MENU };
    app_keys(keys, 3);
  }
  tx_start_wide();
}

// strongest point of the wide sweep away from the carrier and from every
// harmonic in the sweep, not only the ones in the table
static void tx_find_spur(void)
{
  tx_spur_dbm = -200.f;
  for (int i = 0; i < sweep_points; i++) {
    freq_t f = getFrequency(i);
    bool near = f < 3000000;            // the LO feedthrough at the start
    for (freq_t h = tx_freq; h < TX_WIDE_STOP + 3000000 && !near; h += tx_freq)
      near = (f > h ? f - h : h - f) < 3000000;
    if (!near && actual_t[i] > tx_spur_dbm) {
      tx_spur_dbm = actual_t[i];
      tx_spur_freq = f;
    }
  }
}

static void tx_sweep_done(void)
{
  int p = tx_peak();
  freq_t pf = getFrequency(p);
  switch (tx_state) {
  case ST_WIDE:
    if (actual_t[p] - tx_att < (IS_FIND ? FIND_MIN : TX_NO_CARRIER)) {
      if (tx_have) { tx_have = false; tx_draw(); }
      tx_start_wide();
      return;
    }
    tx_freq = pf;
    if (!IS_FIND) tx_find_spur();
    tx_state = ST_ZOOM1;
    tx_center(pf, 4000000);
    tx_status(T_MEASURING_CARRIER);
    return;
  case ST_ZOOM1:
    tx_state = ST_ZOOM2;
    tx_center(pf, 200000);
    return;
  case ST_ZOOM2:
    tx_dbm = actual_t[p];               // the level from the 200 kHz sweep: its RBW holds all of the carrier
    tx_state = ST_ZOOM3;
    tx_center(pf, 20000);               // about 70 Hz a point, for the frequency
    return;
  case ST_ZOOM3:
    tx_freq = tx_center_freq(p);
    tx_have = true;
    tx_harm = 2;
    break;
  case ST_HARM:
    tx_harm_dbm[tx_harm - 2] = actual_t[p];
    tx_harm_ok |= 1 << (tx_harm - 2);
    tx_harm++;
    break;
  }
  tx_draw();
  if (!IS_FIND && tx_harm <= TX_HARM_MAX && tx_freq * tx_harm <= TX_WIDE_STOP) {
    char s[24];
    plot_printf(s, sizeof s, T_MEASURING_HARM, tx_harm);
    tx_state = ST_HARM;
    tx_center(tx_freq * tx_harm, 200000);
    tx_status(s);
  } else {
    tx_start_wide();                    // and again, for a live reading
  }
}

// ---- generator: the LOW output, CW ------------------------------------------------------
static freq_t gen_freq = 10000000;
static int16_t gen_level = -40;         // dBm
static uint8_t gen_field, gen_step = 3; // field 0 frequency, 1 level; step index
static const uint32_t gen_steps[] = { 1000, 10000, 100000, 1000000, 10000000 };

static void gen_draw(void)
{
  char f[16];
  int y = BAR_H + 8;
  app_box(0, BAR_H, LCD_WIDTH, KEY_Y - BAR_H, LCD_BG_COLOR);
  fmt_mhz(f, sizeof f, gen_freq);
  app_colors(gen_field == 0 ? LCD_TRACE_1_COLOR : LCD_FG_COLOR, LCD_BG_COLOR);
  int x = ili9341_drawstring_size(f, 8, y, 2, LCD_WIDTH);
  lcd_printf(x + 4, y + 16, "MHz");
  plot_printf(f, sizeof f, "%d dBm", gen_level);
  app_colors(gen_field == 1 ? LCD_TRACE_1_COLOR : LCD_FG_COLOR, LCD_BG_COLOR);
  ili9341_drawstring_size(f, 8, y + 36, 2, LCD_WIDTH);
  app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
  if (gen_field == 0) plot_printf(f, sizeof f, gen_step >= 3 ? "%d MHz" : "%d kHz",
                                  (int)(gen_steps[gen_step] / (gen_step >= 3 ? 1000000 : 1000)));
  else                plot_printf(f, sizeof f, "%d dB", gen_step ? 10 : 1);
  lcd_printf(8, y + 80, T_GEN_STEP, gen_field == 0 ? T_GEN_FREQ : T_GEN_LEVEL, f);
  lcd_printf(8, y + 102, T_GEN_RANGE, (int)level_min(), (int)level_max());
  lcd_printf(8, y + 116, T_GEN_ON);
  lcd_printf(8, y + 130, T_GEN_HELP);
}

static void gen_apply(void)
{
  if (gen_freq < 100000) gen_freq = 100000;
  if (gen_freq > LOW_MAX) gen_freq = LOW_MAX;
  if (gen_level < level_min()) gen_level = level_min();
  if (gen_level > level_max()) gen_level = level_max();
  set_sweep_frequency(ST_CW, gen_freq);
  set_level(gen_level);
  gen_draw();
}

static void gen_open(void)
{
  app_page = APP_GEN;
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  if (setting.mode != M_GENLOW) set_mode(M_GENLOW);
  set_external_gain(0);
  app_bar(T_GEN_TITLE, T_GEN_OUTPUT);
  static const char *const keys[] = { T_KEY_FIELD, T_KEY_STEP, T_KEY_MENU };
  app_keys(keys, 3);
  gen_apply();
}

static void gen_jog(int dir)
{
  if (gen_field == 0) {
    freq_t s = gen_steps[gen_step];
    gen_freq = (gen_freq / s) * s;      // onto the step
    if (dir > 0) gen_freq += s; else if (gen_freq > s) gen_freq -= s;
  } else {
    gen_level += dir * (gen_step ? 10 : 1);
  }
  gen_apply();
}

static void gen_key(int k)
{
  if (k == 0) { gen_field ^= 1; gen_step = gen_field ? 0 : 3; }
  else if (k == 1) gen_step = gen_field ? !gen_step : (gen_step + 1) % 5;
  else { app_open_menu(); return; }
  gen_draw();
}

// ---- band spectrum: pick a band, then the classic spectrum on it ----------------------
static void band_draw(void)
{
  char f[32], lo[12], hi[12];
  const app_band_t *b = &app_bands[app_band];
  app_box(0, BAR_H, LCD_WIDTH, KEY_Y - BAR_H, LCD_BG_COLOR);
  app_colors(LCD_TRACE_1_COLOR, LCD_BG_COLOR);
  ili9341_drawstring_size(b->name, 8, BAR_H + 12, 3, LCD_WIDTH);
  fmt_mhz_short(lo, sizeof lo, b->lo);
  fmt_mhz_short(hi, sizeof hi, b->hi);
  plot_printf(f, sizeof f, "%s - %s MHz", lo, hi);
  app_colors(LCD_FG_COLOR, LCD_BG_COLOR);
  ili9341_drawstring_10x14(f, 8, BAR_H + 62);
  app_colors(LCD_GRID_COLOR, LCD_BG_COLOR);
  lcd_printf(8, BAR_H + 86, b->hi > LOW_MAX ? T_BAND_HIGH : T_BAND_LOW);
  lcd_printf(8, BAR_H + 108, T_BAND_HELP1);
  lcd_printf(8, BAR_H + 122, T_BAND_HELP2);
}

static void band_open(void)
{
  app_page = APP_BAND;
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  app_bar(T_BAND_TITLE, NULL);
  static const char *const keys[] = { T_KEY_BAND_DOWN, T_KEY_BAND_UP, T_KEY_OPEN, T_KEY_MENU };
  app_keys(keys, 4);
  band_draw();
}

static void band_go(void)
{
  const app_band_t *b = &app_bands[app_band];
  app_input(b->hi);
  set_external_gain(0);
  tx_range(b->lo, b->hi);
  config.hambands |= 1;                 // band limits on the spectrum (not saved)
  app_classic();
}

static void band_step(int d)
{
  app_band = (app_band + d + BAND_COUNT) % BAND_COUNT;
  if (app_page == APP_BAND) { band_draw(); return; }
  tx_open(APP_FIND);                    // find signal: start again on the new band
}

// ---- events ------------------------------------------------------------------------------
void app_sweep_done(void)
{
  if (ui_mode == UI_APP && (app_page == APP_TX || app_page == APP_FIND)) tx_sweep_done();
}

static void app_lever(void)
{
  int status = btn_check();
  if (!status) return;
  if (app_page == APP_MENU) {
    if (status & EVT_BUTTON_SINGLE_CLICK) menu_open_item(app_sel);
    else if (status & EVT_UP) menu_select(app_sel - 1);
    else if (status & EVT_DOWN) menu_select(app_sel + 1);
    return;
  }
  int d = status & EVT_UP ? 1 : status & EVT_DOWN ? -1 : 0;
  if (app_page == APP_GEN) {
    if (status & EVT_BUTTON_SINGLE_CLICK) gen_key(0);
    else if (d) gen_jog(d);
    return;
  }
  if (status & EVT_BUTTON_SINGLE_CLICK) {
    if (app_page == APP_BAND) band_go(); else app_open_menu();
  }
  else if (app_page == APP_TX) { if (d) tx_set_att(tx_att + d); }
  else if (d) band_step(d);
}

static void app_touch(int x, int y)
{
  touch_wait_release();
  if (app_page == APP_MENU) {
    int k = app_key_at(x, y, 3);
    if (k == 0) menu_select(app_sel - 1);
    else if (k == 1) menu_select(app_sel + 1);
    else if (k == 2) menu_open_item(app_sel);
    else if (y >= ROW_Y0 && y < ROW_Y0 + MENU_COUNT * ROW_H) menu_open_item((y - ROW_Y0) / ROW_H);
    return;
  }
  if (app_page == APP_GEN) {
    int k = app_key_at(x, y, 3);
    if (k >= 0) gen_key(k);
    else gen_field = y < BAR_H + 44 ? 0 : 1, gen_draw();    // touch a value to pick it
    return;
  }
  if (app_page == APP_TX) {
    int k = app_key_at(x, y, 3);
    if (k == 0) tx_set_att(tx_att - 10);
    else if (k == 1) tx_set_att(tx_att + 10);
    else if (k == 2) app_open_menu();
    return;
  }
  int k = app_key_at(x, y, 4);          // find signal and band spectrum
  if (k == 0) band_step(-1);
  else if (k == 1) band_step(1);
  else if (k == 2) { if (app_page == APP_BAND) band_go(); else tx_set_att(tx_att >= 60 ? 0 : tx_att + 10); }
  else if (k == 3) app_open_menu();
}

static UI_FUNCTION_CALLBACK(menu_app_cb)
{
  (void)item; (void)data;
  app_open_menu();
}

#endif // __APP__
