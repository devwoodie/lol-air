; Windows 설치 창의 한국어 문구. Tauri 와 NSIS 에 들어 있는 번역 대신 쓴다.
; Tauri 의 Korean.nsh 를 통째로 대신하므로 이름을 빼면 안 된다 (scripts/installer-art.test.mjs 가 확인).
; 뒤쪽 MUI_ 문구는 NSIS 의 것을 다시 정의한 것이라 빌드할 때 "set multiple times" 경고가 나와도 괜찮다.

; 이미 설치되어 있을 때
LangString alreadyInstalled ${LANG_KOREAN} "이미 설치되어 있어요"
LangString alreadyInstalledLong ${LANG_KOREAN} "LOL.AIR ${VERSION} 버전이 이미 설치되어 있어요. 무엇을 할지 고르고 다음을 누르세요."
LangString olderOrUnknownVersionInstalled ${LANG_KOREAN} "이 컴퓨터에 LOL.AIR의 $ExistingVersionKind 버전이 있어요. 먼저 지우고 설치하는 편이 좋아요."
LangString newerVersionInstalled ${LANG_KOREAN} "더 새로운 LOL.AIR가 이미 설치되어 있어요. 이전 버전을 꼭 써야 한다면 지금 버전을 먼저 지우세요."
LangString older ${LANG_KOREAN} "이전"
LangString unknown ${LANG_KOREAN} "알 수 없는"
LangString chooseMaintenanceOption ${LANG_KOREAN} "무엇을 할지 고르세요."
LangString chooseHowToInstall ${LANG_KOREAN} "어떻게 설치할지 고르세요."
LangString addOrReinstall ${LANG_KOREAN} "다시 설치"
LangString uninstallApp ${LANG_KOREAN} "LOL.AIR 지우기"
LangString uninstallBeforeInstalling ${LANG_KOREAN} "지우고 설치"
LangString dontUninstall ${LANG_KOREAN} "지우지 않고 설치"
LangString dontUninstallDowngrade ${LANG_KOREAN} "지우지 않고 설치 (이전 버전으로 바꿀 때는 쓸 수 없어요)"
LangString silentDowngrades ${LANG_KOREAN} "이전 버전은 조용히 설치할 수 없어요. 설치 파일을 직접 열어 주세요.$\n"
LangString unableToUninstall ${LANG_KOREAN} "지우지 못했어요."

; 앱이 켜져 있을 때 (설치·제거 모두에서 나온다)
LangString appRunning ${LANG_KOREAN} "LOL.AIR가 켜져 있어요. 끄고 다시 시도해 주세요."
LangString appRunningOkKill ${LANG_KOREAN} "LOL.AIR가 켜져 있어요.$\n확인을 누르면 끄고 계속해요."
LangString failedToKillApp ${LANG_KOREAN} "LOL.AIR를 끄지 못했어요. 직접 끄고 다시 시도해 주세요."
LangString noPermissionToCloseApp ${LANG_KOREAN} "권한이 없어 LOL.AIR를 끄지 못했어요. 직접 끄고 다시 시도해 주세요."

; 화면을 그리는 데 필요한 WebView2 설치
LangString webview2Downloading ${LANG_KOREAN} "WebView2를 내려받고 있어요..."
LangString webview2DownloadSuccess ${LANG_KOREAN} "WebView2를 내려받았어요."
LangString webview2DownloadError ${LANG_KOREAN} "WebView2를 내려받지 못했어요. ($Webview2DownloadResult)"
LangString installingWebview2 ${LANG_KOREAN} "WebView2를 설치하고 있어요..."
LangString webview2InstallSuccess ${LANG_KOREAN} "WebView2를 설치했어요."
LangString webview2InstallError ${LANG_KOREAN} "WebView2를 설치하지 못했어요. (오류 코드 $Webview2InstallExitCode)"
LangString webview2AbortError ${LANG_KOREAN} "LOL.AIR를 쓰려면 WebView2가 필요한데 설치하지 못했어요. 인터넷 연결을 확인하고 설치 파일을 다시 열어 주세요."

; 처음 화면
LangString MUI_TEXT_WELCOME_INFO_TITLE ${LANG_KOREAN} "LOL.AIR 설치"
LangString MUI_TEXT_WELCOME_INFO_TEXT ${LANG_KOREAN} "다음을 누르면 설치할 폴더를 고를 수 있어요."

; 폴더 고르기
LangString MUI_TEXT_DIRECTORY_TITLE ${LANG_KOREAN} "설치할 폴더"
LangString MUI_TEXT_DIRECTORY_SUBTITLE ${LANG_KOREAN} "바꿀 필요가 없으면 그대로 설치하세요."
LangString directoryTop ${LANG_KOREAN} " "
LangString directoryLabel ${LANG_KOREAN} "폴더"

; 설치 중
LangString MUI_TEXT_INSTALLING_TITLE ${LANG_KOREAN} "설치하고 있어요"
LangString MUI_TEXT_INSTALLING_SUBTITLE ${LANG_KOREAN} "잠시만 기다려 주세요."
LangString MUI_TEXT_FINISH_TITLE ${LANG_KOREAN} "설치가 끝났어요"
LangString MUI_TEXT_FINISH_SUBTITLE ${LANG_KOREAN} "다음을 누르세요."
LangString MUI_TEXT_ABORT_TITLE ${LANG_KOREAN} "설치하지 못했어요"
LangString MUI_TEXT_ABORT_SUBTITLE ${LANG_KOREAN} "설치 파일을 다시 열어 주세요."

; 끝난 화면
LangString MUI_TEXT_FINISH_INFO_TITLE ${LANG_KOREAN} "설치가 끝났어요"
LangString MUI_TEXT_FINISH_INFO_TEXT ${LANG_KOREAN} "창을 닫아도 꺼지지 않아요.$\r$\n완전히 끄려면 작업 표시줄 알림 영역의 LOL.AIR 아이콘에서 종료를 누르세요."
LangString MUI_TEXT_FINISH_RUN ${LANG_KOREAN} "LOL.AIR 실행"
LangString createDesktop ${LANG_KOREAN} "바탕 화면에 바로가기 만들기"

; 제거
LangString MUI_UNTEXT_CONFIRM_TITLE ${LANG_KOREAN} "LOL.AIR 제거"
LangString MUI_UNTEXT_CONFIRM_SUBTITLE ${LANG_KOREAN} "이 컴퓨터에서 LOL.AIR를 지워요."
LangString uninstallTop ${LANG_KOREAN} " "
LangString uninstallLabel ${LANG_KOREAN} "폴더"
LangString deleteAppData ${LANG_KOREAN} "설정과 기록도 지우기"
LangString MUI_UNTEXT_UNINSTALLING_TITLE ${LANG_KOREAN} "지우고 있어요"
LangString MUI_UNTEXT_UNINSTALLING_SUBTITLE ${LANG_KOREAN} "잠시만 기다려 주세요."
LangString MUI_UNTEXT_FINISH_TITLE ${LANG_KOREAN} "LOL.AIR를 지웠어요"
LangString MUI_UNTEXT_FINISH_SUBTITLE ${LANG_KOREAN} "이제 창을 닫아도 돼요."
LangString MUI_UNTEXT_ABORT_TITLE ${LANG_KOREAN} "지우지 못했어요"
LangString MUI_UNTEXT_ABORT_SUBTITLE ${LANG_KOREAN} "잠시 뒤 다시 시도해 주세요."
