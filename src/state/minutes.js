/** Minutes of play per date. The caller only adds time while the game is in front and running. */
export function createMinuteCounter(add) {
  let rest = 0;
  return (ms) => {
    rest += ms;
    while (rest >= 60000) {
      rest -= 60000;
      add();
    }
  };
}
