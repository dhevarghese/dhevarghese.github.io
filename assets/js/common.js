// Publication disclosures work with a keyboard and do not require the theme scripts.
document.querySelectorAll(".paper-row").forEach((row) => {
  const authors = row.querySelector(".more-authors");
  if (authors) {
    authors.addEventListener("click", () => {
      const names = document.getElementById(authors.getAttribute("aria-controls"));
      names.hidden = !names.hidden;
      authors.setAttribute("aria-expanded", String(!names.hidden));
      authors.firstElementChild.hidden = !names.hidden;
      authors.lastElementChild.hidden = names.hidden;
    });
  }

  const controls = row.querySelectorAll(".links button[aria-controls]");
  controls.forEach((button) => {
    button.addEventListener("click", () => {
      const expand = button.getAttribute("aria-expanded") === "false";
      controls.forEach((control) => {
        const open = control === button && expand;
        const panel = document.getElementById(control.getAttribute("aria-controls"));
        panel.hidden = !open;
        panel.classList.toggle("open", open);
        control.setAttribute("aria-expanded", String(open));
      });
    });
  });
});

$(document).ready(function () {
  $("a").removeClass("waves-effect waves-light");

  // bootstrap-toc
  if ($("#toc-sidebar").length) {
    // remove related publications years from the TOC
    $(".publications h2").each(function () {
      $(this).attr("data-toc-skip", "");
    });
    var navSelector = "#toc-sidebar";
    var $myNav = $(navSelector);
    Toc.init($myNav);
    $("body").scrollspy({
      target: navSelector,
    });
  }

  // add css to jupyter notebooks
  const cssLink = document.createElement("link");
  cssLink.href = "../css/jupyter.css";
  cssLink.rel = "stylesheet";
  cssLink.type = "text/css";

  let theme = determineComputedTheme();

  $(".jupyter-notebook-iframe-container iframe").each(function () {
    $(this).contents().find("head").append(cssLink);

    if (theme == "dark") {
      $(this).bind("load", function () {
        $(this).contents().find("body").attr({
          "data-jp-theme-light": "false",
          "data-jp-theme-name": "JupyterLab Dark",
        });
      });
    }
  });
});
