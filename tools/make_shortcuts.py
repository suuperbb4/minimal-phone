"""단축어 '미니멀' 하나를 만들고 shortcuts sign으로 서명해요.

Mac에서만 돼요(shortcuts 명령, iCloud 로그인 필요).
실행 (저장소 루트에서): python3 tools/make_shortcuts.py
결과: public/shortcuts/미니멀.shortcut (서명된 파일)
     dist/shortcuts-unsigned/미니멀.shortcut (서명 전, git에 안 올라가요)

웹앱은 shortcuts://run-shortcut?name=미니멀&input=text&text=<명령> 으로 불러요.
  켜기   → minimal.txt에 '켜짐' → 색상 필터 켬 → 집중 모드 켬(끌 때까지) → 홈 화면
  끄기   → minimal.txt에 '꺼짐' → 색상 필터 끔 → 집중 모드 끔
  앱 이름(APPS) → 그 앱 열기
  설정 / 설정:<이름>(SETTINGS) → 설정 앱(또는 그 안의 화면) 열기. iOS 18은 웹앱에서 설정 주소를 막아서 단축어를 거쳐요.
  (입력 없음) → 자동화가 부를 때. minimal.txt가 '켜짐'이면 집중 모드·색상 필터 다시 켜고 홈 화면으로.
     · 자동화 '앱이 열릴 때'(SNS 튕기기)와 '집중 모드를 끌 때'(몰래 끄기 방지)가 둘 다 이걸 써요.
APPS를 바꾸면 public/app.js의 MAIN_APPS도 같이 바꿔요.
"""
import plistlib
import subprocess
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UNSIGNED = ROOT / 'dist' / 'shortcuts-unsigned'
SIGNED = ROOT / 'public' / 'shortcuts'
NAME = '미니멀'
STATE_FILE = 'minimal.txt'

# 아이폰에 원래 들어 있는 '독서' 집중 모드. 직접 만든 집중 모드는 폰마다 ID가 달라서 공유가 안 돼요.
FOCUS = {'Identifier': 'com.apple.focus.reading', 'DisplayString': '독서'}

# (웹앱이 보내는 이름, 번들 ID, 앱 이름, 팀 ID). 다른 회사 앱 번들 ID는 itunes.apple.com/search로 찾아요.
APPS = [
    ('전화', 'com.apple.mobilephone', '전화', '0000000000'),
    ('카메라', 'com.apple.camera', '카메라', '0000000000'),
    ('알람', 'com.apple.mobiletimer', '시계', '0000000000'),
    ('계산기', 'com.apple.calculator', '계산기', '0000000000'),
    ('지도', 'com.apple.Maps', '지도', '0000000000'),
    ('음악', 'com.apple.Music', '음악', '0000000000'),
    ('열품타', 'com.pallo.passionTimerScoped', '열품타', None),
]

# 설정 화면 바로 가기 (웹앱이 보내는 이름, 열 주소). '설정'은 설정 앱 첫 화면(앱 열기)이라 항상 돼요.
# 아래 주소는 iOS 버전마다 되는지가 달라요. 설정 → 연결 테스트로 확인하고 되는 것만 가이드에 써요.
# iOS 18.7: 색상필터·집중모드2 됨 / 색상필터2는 '앱' 화면, 집중모드는 첫 화면으로 감.
SETTINGS = [
    ('설정:색상필터', 'prefs:root=ACCESSIBILITY&path=DISPLAY_AND_TEXT'),
    ('설정:색상필터2', 'App-prefs:ACCESSIBILITY&path=DISPLAY_AND_TEXT'),
    ('설정:손쉬운사용', 'prefs:root=ACCESSIBILITY'),
    ('설정:집중모드', 'prefs:root=FOCUS'),
    ('설정:집중모드2', 'prefs:root=DO_NOT_DISTURB'),
    # 사용법 유도 화면 후보(확인 전). 다음에 Mac에서 단축어를 다시 만들 때 연결 테스트로 확인해요.
    ('설정:사용법유도', 'prefs:root=ACCESSIBILITY&path=GUIDED_ACCESS_TITLE'),
]


def uid():
    return str(uuid.uuid4()).upper()


def act(ident, **params):
    params.setdefault('UUID', uid())
    return {'WFWorkflowActionIdentifier': ident, 'WFWorkflowActionParameters': params}


def out_ref(action, name):
    """앞 동작의 결과를 가리키는 값."""
    return {'OutputUUID': action['WFWorkflowActionParameters']['UUID'], 'Type': 'ActionOutput', 'OutputName': name}


def attach(value):
    return {'Value': value, 'WFSerializationType': 'WFTextTokenAttachment'}


def var_input(value):
    return {'Type': 'Variable', 'Variable': attach(value)}


SHORTCUT_INPUT = {'Type': 'ExtensionInput'}


def if_block(input_value, condition, body, string=None):
    """만약 … 이면 body, 만약 종료."""
    g = uid()
    start = {'GroupingIdentifier': g, 'WFControlFlowMode': 0, 'WFCondition': condition, 'WFInput': var_input(input_value)}
    if string is not None:
        start['WFConditionalActionString'] = string
    return [
        act('is.workflow.actions.conditional', **start),
        *body,
        act('is.workflow.actions.conditional', GroupingIdentifier=g, WFControlFlowMode=2),
    ]


def save_state(text):
    t = act('is.workflow.actions.gettext', WFTextActionText=text)
    s = act('is.workflow.actions.documentpicker.save', WFAskWhereToSave=False, WFFileDestinationPath=STATE_FILE,
            WFSaveFileOverwrite=True, WFInput=attach(out_ref(t, '텍스트')))
    return [t, s]


def color_filter(on):
    return act('com.apple.UniversalAccess.UASettingsShortcuts.UAToggleColorFiltersIntent',
               operation='turn', state=bool(on), ShowWhenRun=False)


def focus(on):
    p = {'Operation': 'Turn', 'Enabled': 1 if on else 0, 'FocusModes': FOCUS}
    if on:
        p['AssertionType'] = 'Turned Off'  # 끌 때까지
    return act('is.workflow.actions.dnd.set', **p)


def home():
    return act('is.workflow.actions.returntohomescreen')


def open_app(bundle, name, team):
    app = {'BundleIdentifier': bundle, 'Name': name}
    if team:
        app['TeamIdentifier'] = team
    return act('is.workflow.actions.openapp', WFAppIdentifier=bundle, WFSelectedApp=app)


def open_url(url):
    return act('is.workflow.actions.openurl', WFInput=url)


def build_actions():
    # iOS 18은 '단축어 입력'을 바로 비교하면 '값이 있음/없음'만 허용해요(‘다음과 같음’ 칸이 빈칸이 됨).
    # 그래서 맨 앞에서 텍스트 동작에 단축어 입력을 넣고, 그 텍스트로 비교해요.
    cmd = act('is.workflow.actions.gettext', WFTextActionText={
        'Value': {'string': '￼', 'attachmentsByRange': {'{0, 1}': SHORTCUT_INPUT}},
        'WFSerializationType': 'WFTextTokenString',
    })
    c = out_ref(cmd, '텍스트')
    a = [cmd]
    a += if_block(c, 4, [*save_state('켜짐'), color_filter(True), focus(True), home()], '켜기')
    a += if_block(c, 4, [*save_state('꺼짐'), color_filter(False), focus(False)], '끄기')
    for key, bundle, name, team in APPS:
        a += if_block(c, 4, [open_app(bundle, name, team)], key)
    a += if_block(c, 4, [open_app('com.apple.Preferences', '설정', '0000000000')], '설정')
    for key, url in SETTINGS:
        a += if_block(c, 4, [open_url(url)], key)
    # 입력 없음: 자동화가 부른 경우
    get_file = act('is.workflow.actions.documentpicker.open', WFGetFilePath=STATE_FILE,
                   WFShowFilePicker=False, WFFileErrorIfNotFound=False)
    get_text = act('is.workflow.actions.detect.text', WFInput=attach(out_ref(get_file, '파일')))
    guard = if_block(out_ref(get_text, '텍스트'), 99, [focus(True), color_filter(True), home()], '켜짐')
    a += if_block(SHORTCUT_INPUT, 101, [get_file, get_text, *guard])
    return a


def workflow(actions):
    return {
        'WFWorkflowClientVersion': '1146.14',
        'WFWorkflowMinimumClientVersion': 900,
        'WFWorkflowMinimumClientVersionString': '900',
        'WFWorkflowIcon': {'WFWorkflowIconStartColor': 255, 'WFWorkflowIconGlyphNumber': 59446},
        'WFWorkflowImportQuestions': [],
        'WFWorkflowTypes': [],
        'WFWorkflowInputContentItemClasses': ['WFStringContentItem'],
        'WFWorkflowOutputContentItemClasses': [],
        'WFWorkflowHasShortcutInputVariables': True,
        'WFQuickActionSurfaces': [],
        'WFWorkflowActions': actions,
    }


def main():
    UNSIGNED.mkdir(parents=True, exist_ok=True)
    SIGNED.mkdir(parents=True, exist_ok=True)
    src = UNSIGNED / f'{NAME}.shortcut'
    dst = SIGNED / f'{NAME}.shortcut'
    with open(src, 'wb') as f:
        plistlib.dump(workflow(build_actions()), f, fmt=plistlib.FMT_BINARY)
    r = subprocess.run(['shortcuts', 'sign', '--mode', 'anyone', '--input', str(src), '--output', str(dst)],
                       capture_output=True, text=True)
    ok = r.returncode == 0 and dst.exists()
    print(('서명 완료 ' if ok else '서명 실패 ') + NAME, (r.stderr or r.stdout).strip())


if __name__ == '__main__':
    main()
