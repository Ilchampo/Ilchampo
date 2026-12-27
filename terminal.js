// A local navigator. Only the destinations below can be opened by a command.
(() => {
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="terminal" aria-labelledby="terminal-title">
      <div class="terminal-bar">
        <strong id="terminal-title">pablo@quito:~</strong>
        <button data-close aria-label="Close terminal" title="Close (Esc)">×</button>
      </div>
      <div class="terminal-intro">
        <p>Explore the site. Type a command or try one below.</p>
        <div class="shortcuts">
          <button data-command="help">help</button>
          <button data-command="whoami">whoami</button>
          <button data-command="ls">ls</button>
          <button data-command="cd projects">cd projects</button>
        </div>
      </div>
      <div id="output" role="log" aria-label="Command output" aria-live="polite"></div>
      <form>
        <label for="command"><span aria-hidden="true">$</span><span class="sr-only">Command</span></label>
        <input id="command" placeholder="help" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="180" autofocus>
        <button type="submit" aria-label="Run command" title="Run command">↵</button>
      </form>
    </dialog>
  `);

  const dialog = document.querySelector("#terminal");

  const input = dialog.querySelector("#command");
  const output = dialog.querySelector("#output");
  const destinations = [
    "about", "stack", "projects", "experience", "lab", "library", "writing",
    "contact", "zupper", "orimetrics", "northflank",
  ];
  const commands = ["help", "whoami", "ls", "cd ", "open ", "clear", "exit"];
  const history = [];
  let position = 0;
  let draft = "";

  function href(name) {
    if (name === "library") return "library.html";
    if (destinations.includes(name)) {
      const prefix = document.getElementById("about") ? "" : "index.html";
      return prefix + "#" + name;
    }
  }

  function link(label, url) {
    const anchor = document.createElement("a");
    anchor.textContent = label;
    anchor.href = url;
    return anchor;
  }

  function run(value) {
    const line = value.trim();
    input.value = "";
    input.focus();
    if (!line) return;

    if (history.at(-1) !== line) history.push(line);
    if (history.length > 50) history.shift();
    position = history.length;

    const [command, ...args] = line.toLowerCase().split(/\s+/);
    if (command === "exit") return dialog.close();
    if (command === "clear") return output.replaceChildren();

    const entry = document.createElement("div");
    const echo = document.createElement("span");
    echo.textContent = `$ ${line}`;
    entry.append(echo);

    if (command === "help") {
      entry.append(
        "whoami · About me", document.createElement("br"),
        "ls · List destinations", document.createElement("br"),
        "cd projects · Jump to a section", document.createElement("br"),
        "open zupper · Read a case study", document.createElement("br"),
        "open library · Browse the books", document.createElement("br"),
        "clear · Clear output   /   exit · Close terminal",
      );
    } else if (command === "whoami") {
      entry.append(
        "Pablo Beltrán · Full-Stack Product Engineer", document.createElement("br"),
        "Quito, Ecuador (UTC−5) · Open to remote roles", document.createElement("br"),
        link("Email", "mailto:beltranflores.juan@gmail.com"), "  ",
        link("GitHub", "https://github.com/Ilchampo"), "  ",
        link("LinkedIn", "https://www.linkedin.com/in/pablobeltran1405/"),
      );
    } else if (command === "ls") {
      for (const name of destinations) {
        entry.append(link(`~/${name}`, href(name)), "  ");
      }
    } else {
      const path = command === "cd" || command === "open" ? args.join(" ") : line.toLowerCase();
      const name = path.replace(/^[~.]?\//, "").replace(/\/$/, "");
      const url = href(!name || name === "~" ? "about" : name);
      if (url) {
        dialog.close();
        location.assign(url);
        return;
      }
      entry.append("Unknown command or destination. Try help or ls.");
    }

    output.append(entry);
    if (output.childElementCount > 50) output.firstElementChild.remove();
    output.scrollTop = output.scrollHeight;
  }

  input.addEventListener("keydown", (event) => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (position === history.length) draft = input.value;
      const step = event.key === "ArrowUp" ? -1 : 1;
      position = Math.max(0, Math.min(history.length, position + step));
      input.value = history[position] ?? draft;
      event.preventDefault();
    }

    // Leave Tab alone unless it actually completes a unique word.
    if (event.key === "Tab" && input.selectionStart === input.value.length) {
      const word = input.value.split(/[\s/]/).pop();
      if (!word) return;
      const choices = word === input.value ? [...commands, ...destinations] : destinations;
      const matches = choices.filter((name) => name.startsWith(word.toLowerCase()));
      if (matches.length === 1 && matches[0] !== word) {
        input.setRangeText(matches[0], input.value.length - word.length, input.value.length, "end");
        event.preventDefault();
      }
    }
  });

  dialog.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    run(input.value);
  });
  dialog.querySelectorAll("[data-command]").forEach((button) => {
    button.addEventListener("click", () => run(button.dataset.command));
  });
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("a")) dialog.close();
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });

  document.querySelectorAll("[data-terminal]").forEach((button) => {
    button.addEventListener("click", () => {
      // Some browsers don't focus a clicked button. Give the dialog a return target.
      button.focus({ preventScroll: true });
      dialog.showModal();
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "`" || event.defaultPrevented || event.repeat || dialog.open ||
        event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        event.target.isContentEditable || event.target.matches("input, textarea, select")) return;
    event.preventDefault();
    dialog.showModal();
  });
})();
