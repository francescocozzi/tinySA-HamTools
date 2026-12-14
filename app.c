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

enum { APP_MENU, APP_TX };
static uint8_t app_page;
static uint8_t app_sel;

#define BAR_H      18
#define KEY_Y      (LCD_HEIGHT - 26)
#define KEY_H      26
#define ROW_Y0     (BAR_H + 6)
#define ROW_H      30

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
  app_box(0, 0, LCD_WIDTH, BAR_H, LCD_DARK_GREY);
  app_colors(LCD_TRACE_1_COLOR, LCD_DARK_GREY);
  lcd_set_font(FONT_NORMAL);
  lcd_printf(4, 4, "%s", title);
  if (right) {
    app_colors(LCD_FG_COLOR, LCD_DARK_GREY);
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
    app_box(i * w + 2, KEY_Y + 2, w - 4, KEY_H - 2, LCD_DARK_GREY);
    app_colors(LCD_TRACE_1_COLOR, LCD_DARK_GREY);
    lcd_printf(i * w + (w - app_text_width(labels[i])) / 2, KEY_Y + 9, "%s", labels[i]);
  }
}

static int app_key_at(int x, int y, int n)
{
  return y >= KEY_Y ? x * n / LCD_WIDTH : -1;
}

// ---- the list menu ----------------------------------------------------------------
static const char *const menu_items[] = { T_TX_CHECK, T_FULL_INSTRUMENT };
#define MENU_COUNT  (int)(sizeof(menu_items) / sizeof(menu_items[0]))

static void menu_row(int i)
{
  int y = ROW_Y0 + i * ROW_H;
  uint16_t bg = i == app_sel ? LCD_DARK_GREY : LCD_BG_COLOR;
  app_box(0, y, LCD_WIDTH, ROW_H - 2, bg);
  if (i == app_sel) app_box(0, y, 4, ROW_H - 2, LCD_TRACE_1_COLOR);
  app_colors(i == app_sel ? LCD_TRACE_1_COLOR : LCD_FG_COLOR, bg);
  ili9341_drawstring_10x14(menu_items[i], 14, y + 7);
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

static void tx_open(void);

static void menu_open_item(int i)
{
  if (i == 0) { tx_open(); return; }
  // the classic tinySA: give its screen back
  ui_mode = UI_NORMAL;
  area_width  = AREA_WIDTH_NORMAL;
  area_height = AREA_HEIGHT_NORMAL;
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  redraw_frame();
  request_to_redraw_grid();
  redraw_request |= REDRAW_AREA | REDRAW_FREQUENCY | REDRAW_CAL_STATUS | REDRAW_BATTERY;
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
  app_page = APP_MENU;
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

enum { ST_WIDE, ST_ZOOM1, ST_ZOOM2, ST_ZOOM3, ST_HARM };
static uint8_t  tx_state, tx_harm;      // tx_harm: 2..TX_HARM_MAX while in ST_HARM
static int8_t   tx_att = 40;            // dB of the external attenuator
static bool     tx_have;                // a carrier was found
static freq_t   tx_freq, tx_spur_freq;
static float    tx_dbm, tx_spur_dbm;
static float    tx_harm_dbm[TX_HARM_MAX - 1];
static uint8_t  tx_harm_ok;             // bit n-2: harmonic n measured

static void tx_range(freq_t start, freq_t stop)
{
  set_sweep_frequency(ST_START, start);
  set_sweep_frequency(ST_STOP, stop);
}

static void tx_center(freq_t f, freq_t span)
{
  tx_range(f > span / 2 ? f - span / 2 : 0, f + span / 2);
}

static int tx_peak(void)
{
  int best = 0;
  for (int i = 1; i < sweep_points; i++)
    if (actual_t[i] > actual_t[best]) best = i;
  return best;
}

static void fmt_mhz(char *buf, int len, freq_t f)
{
  plot_printf(buf, len, "%d.%06d", (int)(f / 1000000), (int)(f % 1000000));
}

static void tx_draw_bar(void)
{
  char r[16];
  plot_printf(r, sizeof r, T_ATT_FMT, tx_att);
  app_bar(T_TX_TITLE, r);
}

static void tx_draw(void)
{
  char buf[40], f[16];
  int y = BAR_H + 4;
  app_box(0, BAR_H, LCD_WIDTH, KEY_Y - BAR_H, LCD_BG_COLOR);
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
  tx_range(TX_WIDE_START, TX_WIDE_STOP);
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

static void tx_open(void)
{
  app_page = APP_TX;
  ili9341_set_background(LCD_BG_COLOR);
  ili9341_clear_screen();
  if (setting.mode != M_LOW) set_mode(M_LOW);
  set_RBW(0);                           // auto
  set_external_gain(-tx_att);
  tx_have = false;
  tx_harm_ok = 0;
  tx_draw_bar();
  tx_draw();
  static const char *const keys[] = { T_KEY_ATT_DOWN, T_KEY_ATT_UP, T_KEY_MENU };
  app_keys(keys, 3);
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
    if (actual_t[p] - tx_att < TX_NO_CARRIER || pf < 3000000) {
      if (tx_have) { tx_have = false; tx_draw(); }
      tx_start_wide();
      return;
    }
    tx_freq = pf;
    tx_find_spur();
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
    tx_freq = pf;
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
  if (tx_harm <= TX_HARM_MAX && tx_freq * tx_harm <= TX_WIDE_STOP) {
    char s[24];
    plot_printf(s, sizeof s, T_MEASURING_HARM, tx_harm);
    tx_state = ST_HARM;
    tx_center(tx_freq * tx_harm, 200000);
    tx_status(s);
  } else {
    tx_start_wide();                    // and again, for a live reading
  }
}

// ---- events ------------------------------------------------------------------------------
void app_sweep_done(void)
{
  if (ui_mode == UI_APP && app_page == APP_TX) tx_sweep_done();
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
  if (status & EVT_BUTTON_SINGLE_CLICK) app_open_menu();
  else if (status & EVT_UP) tx_set_att(tx_att + 1);
  else if (status & EVT_DOWN) tx_set_att(tx_att - 1);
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
  int k = app_key_at(x, y, 3);
  if (k == 0) tx_set_att(tx_att - 10);
  else if (k == 1) tx_set_att(tx_att + 10);
  else if (k == 2) app_open_menu();
}

static UI_FUNCTION_CALLBACK(menu_app_cb)
{
  (void)item; (void)data;
  app_open_menu();
}

#endif // __APP__
