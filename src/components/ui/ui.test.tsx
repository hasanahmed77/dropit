import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button, Input, MonoUrl, Row, Segmented } from "./index";

describe("Button", () => {
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Copy link</Button>);
    expect(screen.getByRole("button", { name: "Copy link" })).toHaveAttribute("type", "button");
  });

  it("applies the requested variant", () => {
    render(<Button variant="accent">Add files</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("data-variant", "accent");
  });
});

describe("Input", () => {
  it("links the label and shows the prefix", () => {
    render(
      <Input
        label="Username"
        name="username"
        prefix="ezdeck.vercel.app/"
        defaultValue="mustakim"
      />,
    );
    expect(screen.getByLabelText("USERNAME")).toHaveValue("mustakim");
    expect(screen.getByText("ezdeck.vercel.app/")).toBeInTheDocument();
  });

  it("announces errors to assistive tech", () => {
    render(<Input label="Username" name="username" error="That name's taken." />);
    const input = screen.getByLabelText("USERNAME");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("That name's taken.");
  });
});

describe("MonoUrl", () => {
  it("renders the full path people will type", () => {
    const { container } = render(
      <MonoUrl host="ezdeck.vercel.app" username="mustakim" folder="cse327" highlight="folder" />,
    );
    expect(container).toHaveTextContent("ezdeck.vercel.app/mustakim/cse327");
  });

  it("defaults to the deployed site's host", () => {
    const { container } = render(<MonoUrl username="you" />);
    expect(container).toHaveTextContent(/^[a-z0-9.:-]+\/you$/);
  });
});

describe("Row", () => {
  it("renders title, meta and actions", () => {
    render(
      <ul>
        <Row title="/cse327" meta="1 file · 2 days left" actions={<Button aria-label="Copy" />} />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("/cse327");
    expect(screen.getByText("1 file · 2 days left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
  });
});

describe("Segmented", () => {
  const options = [
    { value: "7d", label: "7 days" },
    { value: "30d", label: "30 days" },
    { value: "semester", label: "Semester" },
  ] as const;

  function Harness({ onChange }: { onChange?: (v: string) => void }) {
    const [value, setValue] = useState<(typeof options)[number]["value"]>("30d");
    return (
      <Segmented
        label="Keep for"
        options={options}
        value={value}
        onChange={(v) => {
          setValue(v);
          onChange?.(v);
        }}
      />
    );
  }

  it("is a radio group with one checked option", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Keep for" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "30 days" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "7 days" })).toHaveAttribute("aria-checked", "false");
  });

  it("selects on click", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Semester" }));
    expect(onChange).toHaveBeenCalledWith("semester");
    expect(screen.getByRole("radio", { name: "Semester" })).toHaveAttribute("aria-checked", "true");
  });

  it("moves with arrow keys and wraps around", async () => {
    render(<Harness />);
    screen.getByRole("radio", { name: "30 days" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Semester" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "7 days" })).toHaveAttribute("aria-checked", "true");
  });
});
