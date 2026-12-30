import { render, screen } from "@testing-library/react";
import App from "./App";

describe("App", () => {
  it("앱 이름과 연결 대기 상태를 보여 준다", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "LOL.AIR" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
  });

  it("비보증 문구를 보여 준다", () => {
    render(<App />);
    expect(screen.getByText(/Riot Games 의 보증을 받지 않았으며/)).toBeInTheDocument();
  });
});
