/**
 * The shared (every-day) line ids the engine plays. Day-specific ids come from days/*.json and
 * story.json. No words here: the text is in content/lines.json.
 */
export const LINE = {
  pick: 'ui_pick', iAm: 'ui_i_am', start: 'ui_start', resume: 'ui_continue', wait: 'ui_wait', weekDone: 'ui_week_done',
  closed: 'ui_closed', arrow: 'ui_arrow',
  wake: ['am_wake_me', 'am_wake', 'am_kid_yes'],
  prompt: { bed: 'am_bed_prompt', wash: 'am_teeth_prompt', dress: 'am_dress_prompt', eat: 'am_eat_prompt' },
  done: { bed: ['am_bed'], wash: ['am_teeth', 'am_face'], eat: ['am_eat'] },
  colorPrompt: 'am_color_prompt', letterArrives: 'am_letter', doorLocked: 'am_door_locked',
  goodbye: ['am_kid_bye', 'am_bye_me', 'am_go'],
  good: ['fb_good_1', 'fb_good_2', 'fb_good_3', 'fb_good_4'],
  retry: ['fb_try_1', 'fb_try_2'], show: 'fb_show', listen: 'fb_listen',
  wordLost: 'fb_word_lost', pickFriend: 'fb_pick_friend', change: 'o_change',
  found: 'f_found', quiz: 'f_quiz', friend: 'f_friend',
  petEats: 'rg_eat', petGrows: 'rg_grow', petSleeps: 'rg_sleep',
  reply: 'st_reply', send: 'st_send',
  home: 'pm_home', night: 'pm_night', sticker: 'pm_sticker', goodnight: ['pm_kid', 'pm_good'],
};
