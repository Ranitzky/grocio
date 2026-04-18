import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { predefinedCategoryColors, THEME_STORAGE_KEY } from "./lib/grocio";

describe("Grocio", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("filters products and opens the quantity dialog", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.type(screen.getByPlaceholderText("Was brauchst du?"), "Ei");

    await user.click(screen.getByRole("button", { name: /Vorschlag Eier/i }));

    expect(screen.getByRole("dialog", { name: /Eier/i })).toBeInTheDocument();
    expect(screen.getByText("Zur Liste hinzufügen")).toBeInTheDocument();
  });

  it("adds the selected quantity to an existing item instead of duplicating it", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.type(screen.getByPlaceholderText("Was brauchst du?"), "Ban");
    await user.click(screen.getByRole("button", { name: /Vorschlag Banane/i }));
    await user.click(screen.getByRole("button", { name: "Menge erhöhen" }));
    await user.click(screen.getByRole("button", { name: "Zur Liste hinzufügen" }));

    expect(screen.getByText("8 Stk")).toBeInTheDocument();
    expect(screen.getAllByText("Banane")).toHaveLength(1);
  });

  it("keeps separate rows when the same product is added with a different unit", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.type(screen.getByPlaceholderText("Was brauchst du?"), "Ban");
    await user.click(screen.getByRole("button", { name: /Vorschlag Banane/i }));
    await user.click(screen.getByRole("button", { name: "kg" }));
    await user.click(screen.getByRole("button", { name: "Zur Liste hinzufügen" }));

    const pieceItem = screen.getByRole("button", { name: /Banane 6 Stk/i });
    const kiloItem = screen.getByRole("button", { name: /Banane 1 kg/i });

    expect(screen.getAllByText("Banane")).toHaveLength(2);
    expect(pieceItem).toHaveAttribute("aria-pressed", "false");
    expect(kiloItem).toHaveAttribute("aria-pressed", "false");

    await user.click(kiloItem);

    expect(pieceItem).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /Banane 1 kg/i })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps checked items in the same category", async () => {
    const user = userEvent.setup();

    render(<App />);

    const milkItem = screen.getByRole("button", { name: /Milch 2 l/i });

    expect(milkItem.querySelectorAll("svg")).toHaveLength(1);
    expect(within(milkItem).queryByText("Tippen zum Abhaken")).not.toBeInTheDocument();

    await user.click(milkItem);

    const dairyCard = screen.getByRole("article", { name: "Kategorie Milchprodukte" });

    expect(within(dairyCard).getByText("Milch")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Milch 2 l/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Milch 2 l/i }).querySelectorAll("svg")).toHaveLength(2);
    expect(within(screen.getByRole("button", { name: /Milch 2 l/i })).queryByText("Erledigt")).not.toBeInTheDocument();
  });

  it("lets categories be collapsed and expanded manually", async () => {
    const user = userEvent.setup();

    render(<App />);

    const dairyCard = screen.getByRole("article", { name: "Kategorie Milchprodukte" });

    expect(within(dairyCard).getByText("Milch")).toBeInTheDocument();

    await user.click(within(dairyCard).getByRole("button", { name: /Kategorie Milchprodukte zuklappen/i }));

    expect(within(dairyCard).queryByText("Milch")).not.toBeInTheDocument();

    await user.click(within(dairyCard).getByRole("button", { name: /Kategorie Milchprodukte aufklappen/i }));

    expect(within(dairyCard).getByText("Milch")).toBeInTheDocument();
  });

  it("auto-collapses completed categories and shows the completed label", async () => {
    const user = userEvent.setup();

    render(<App />);

    const householdCard = screen.getByRole("article", { name: "Kategorie Haushalt" });

    expect(within(householdCard).getByText("alles erledigt")).toBeInTheDocument();
    expect(within(householdCard).queryByText("Toilettenpapier")).not.toBeInTheDocument();

    await user.click(within(householdCard).getByRole("button", { name: /Kategorie Haushalt aufklappen/i }));

    expect(within(householdCard).getByText("Toilettenpapier")).toBeInTheDocument();

    const fruitCard = screen.getByRole("article", { name: "Kategorie Obst" });

    await user.click(screen.getByRole("button", { name: /Banane 6 Stk/i }));

    expect(within(fruitCard).getByText("alles erledigt")).toBeInTheDocument();
    expect(within(fruitCard).queryByText("Banane")).not.toBeInTheDocument();
  });

  it("shows quick-picks only for categories with open items and opens collapsed categories on click", async () => {
    const user = userEvent.setup();

    render(<App />);

    expect(screen.getByRole("button", { name: "Zur Kategorie Gemüse springen" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zur Kategorie Obst springen" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Zur Kategorie Haushalt springen" })).not.toBeInTheDocument();

    const dairyCard = screen.getByRole("article", { name: "Kategorie Milchprodukte" });
    await user.click(within(dairyCard).getByRole("button", { name: /Kategorie Milchprodukte zuklappen/i }));

    expect(within(dairyCard).queryByText("Milch")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Zur Kategorie Milchprodukte springen" }));

    expect(within(dairyCard).getByText("Milch")).toBeInTheDocument();
  });

  it("still renders when localStorage access fails", () => {
    const originalLocalStorage = window.localStorage;

    Object.defineProperty(window, "localStorage", {
      value: {
        getItem: () => {
          throw new Error("storage blocked");
        },
        setItem: () => {
          throw new Error("storage blocked");
        },
        removeItem: () => {},
        clear: () => {}
      },
      configurable: true
    });

    try {
      render(<App />);

      expect(screen.getByPlaceholderText("Was brauchst du?")).toBeInTheDocument();
      expect(screen.getByText("Grocio")).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "localStorage", {
        value: originalLocalStorage,
        configurable: true
      });
    }
  });

  it("persists the manually selected theme across a remount", async () => {
    const user = userEvent.setup();
    const firstRender = render(<App />);

    expect(document.documentElement.dataset.theme).toBe("dark");

    await user.click(screen.getByRole("button", { name: "Einstellungen öffnen" }));
    await user.click(screen.getByRole("button", { name: "Theme wechseln" }));

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    firstRender.unmount();
    render(<App />);

    expect(document.documentElement.dataset.theme).toBe("light");
    await user.click(screen.getByRole("button", { name: "Einstellungen öffnen" }));
    expect(screen.getByRole("button", { name: "Theme wechseln" })).toHaveAttribute("aria-pressed", "false");
  });

  it("creates a custom product from free text search and persists it for later suggestions", async () => {
    const user = userEvent.setup();
    const firstRender = render(<App />);

    await user.type(screen.getByPlaceholderText("Was brauchst du?"), "Salami");
    await user.click(screen.getByRole("button", { name: /Eigenes Produkt Salami anlegen/i }));

    expect(screen.getByRole("dialog", { name: /Produkt anlegen/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Produkt anlegen und hinzufügen" }));

    expect(screen.getByRole("button", { name: /Salami 1 Stk/i })).toBeInTheDocument();

    firstRender.unmount();
    render(<App />);

    await user.type(screen.getByPlaceholderText("Was brauchst du?"), "Salami");

    expect(screen.getByRole("button", { name: /Vorschlag Salami/i })).toBeInTheDocument();
  });

  it("lets users add custom categories and products from settings", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.click(screen.getByRole("button", { name: "Einstellungen öffnen" }));

    await user.type(screen.getByPlaceholderText("Zum Beispiel Tiefkühlkost"), "Wurst");
    expect(predefinedCategoryColors).toHaveLength(10);
    expect(screen.getByRole("button", { name: "Kategorienfarbe: Farbe 10" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kategorienfarbe: Farbe 11" })).not.toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Kategorie-Icon Suche" }), "ham");
    await user.click(screen.getByRole("button", { name: "Kategorie-Icon: Schinken" }));
    await user.click(screen.getByRole("button", { name: "Kategorie anlegen" }));

    expect(screen.getByText("Eigen")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("Zum Beispiel Salami"), "Salami");
    await user.selectOptions(screen.getByRole("combobox", { name: "Kategorie" }), "Wurst");
    await user.type(screen.getByRole("textbox", { name: "Produkt-Icon Suche" }), "beef");
    await user.click(screen.getByRole("button", { name: "Produkt-Icon: Rind" }));
    await user.click(screen.getByRole("button", { name: "Produkt anlegen" }));

    expect(screen.getByText("Wurst · Stk")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Produkt Salami bearbeiten" }));
    await user.type(screen.getByRole("textbox", { name: "Produkt Salami Icon Suche" }), "hamburger");
    await user.click(screen.getByRole("button", { name: "Produkt Salami Icon: Burger" }));
    await user.click(screen.getByRole("button", { name: "Kategorie Wurst bearbeiten" }));
    await user.type(screen.getByRole("textbox", { name: "Kategorie Wurst Icon Suche" }), "pizza");
    await user.click(screen.getByRole("button", { name: "Kategorie Wurst Icon: Pizza" }));
    await user.click(screen.getByRole("button", { name: "Dialog schließen" }));

    await user.type(screen.getByPlaceholderText("Was brauchst du?"), "Salami");

    expect(screen.getByRole("button", { name: /Vorschlag Salami in Wurst/i })).toBeInTheDocument();
  });
});
