import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

const KO_TEXT = /보증을 받지 않았으며/;
const EN_TEXT = /LOL\.AIR isn't endorsed by Riot Games/;

function openInfo() {
  const button = screen.getByRole("button", { name: "정보" });
  fireEvent.click(button);
  return button;
}

describe("App", () => {
  it("가운데에 움직이는 로고를 보여 준다", () => {
    render(<App />);
    const heading = screen.getByRole("heading", { name: "LOL.AIR" });
    const logo = heading.querySelector("svg");
    expect(logo).not.toBeNull();
    expect(logo?.querySelector(".animate-logo-wind")).not.toBeNull();
  });

  it("연결 대기 상태를 두 줄로 알린다", () => {
    render(<App />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("롤 클라이언트를 기다리는 중");
    expect(status).toHaveTextContent("League of Legends를 켜면 자동으로 연결돼요");
  });

  it("메인 화면에는 비보증 문구가 없다", () => {
    render(<App />);
    expect(screen.queryByText(KO_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(EN_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("정보 버튼을 누르면 한국어·영어 비보증 문구를 대화상자로 보여 준다", () => {
    render(<App />);
    openInfo();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent(KO_TEXT);
    expect(dialog).toHaveTextContent(EN_TEXT);
  });

  it("열리면 닫기 버튼에 포커스가 가고, 닫으면 정보 버튼으로 돌아온다", () => {
    render(<App />);
    const trigger = openInfo();
    const close = screen.getByRole("button", { name: "닫기" });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("ESC 로 닫힌다", () => {
    render(<App />);
    openInfo();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("바깥을 누르면 닫히고, 안쪽을 누르면 닫히지 않는다", () => {
    render(<App />);
    openInfo();
    fireEvent.mouseDown(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByTestId("dialog-backdrop"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
