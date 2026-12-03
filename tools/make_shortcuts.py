"""미니멀 단축어 파일(.shortcut)을 만들고 shortcuts sign으로 서명해요.

Mac에서만 돼요(shortcuts 명령, iCloud 로그인 필요).
실행 (저장소 루트에서): python3 tools/make_shortcuts.py
결과: public/shortcuts/ (서명된 파일, 웹앱 설정 가이드의 '추가' 버튼이 이걸 받아요)
     dist/shortcuts-unsigned/ (서명 전 파일, git에 안 올라가요)
여기 목록을 바꾸면 public/app.js의 SHORTCUT_FILES도 같이 바꿔요.
"""
import plistlib
import subprocess
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UNSIGNED = ROOT / 'dist' / 'shortcuts-unsigned'
SIGNED = ROOT / 'public' / 'shortcuts'

STATE_FILE = 'minimal.txt'
FOCUS_NAME = '미니멀'
# 직접 만든 집중 모드는 폰마다 ID가 달라요. 그래서 '추가'할 때 고르게 해요(가져오기 질문).
FOCUS_PLACEHOLDER = {'Identifier': 'com.apple.focus.custom', 'DisplayString': FOCUS_NAME}


def uid():
    return str(uuid.uuid4()).upper()


def text_action(text):
    u = uid()
    return u, {
        'WFWorkflowActionIdentifier': 'is.workflow.actions.gettext',
        'WFWorkflowActionParameters': {'UUID': u, 'WFTextActionText': text},
    }


def save_file_action(input_uuid):
    return {
        'WFWorkflowActionIdentifier': 'is.workflow.actions.documentpicker.save',
        'WFWorkflowActionParameters': {
            'UUID': uid(),
            'WFAskWhereToSave': False,
            'WFFileDestinationPath': STATE_FILE,
            'WFSaveFileOverwrite': True,
            'WFInput': {
                'Value': {'OutputUUID': input_uuid, 'Type': 'ActionOutput', 'OutputName': '텍스트'},
                'WFSerializationType': 'WFTextTokenAttachment',
            },
        },
    }


def focus_action(enabled):
    p = {
        'UUID': uid(),
        'Operation': 'Turn',
        'Enabled': 1 if enabled else 0,
        'FocusModes': FOCUS_PLACEHOLDER,
    }
    if enabled:
        p['AssertionType'] = 'Turned Off'  # 끌 때까지
    return {'WFWorkflowActionIdentifier': 'is.workflow.actions.dnd.set', 'WFWorkflowActionParameters': p}


def focus_question(index, verb):
    return {
        'ActionIndex': index,
        'Category': 'Parameter',
        'ParameterKey': 'FocusModes',
        'Text': f"{verb} 집중 모드를 골라 주세요. ‘{FOCUS_NAME}’을 고르면 돼요.",
        'DefaultValue': FOCUS_PLACEHOLDER,
    }


def open_app_action(bundle, name):
    return {
        'WFWorkflowActionIdentifier': 'is.workflow.actions.openapp',
        'WFWorkflowActionParameters': {
            'UUID': uid(),
            'WFAppIdentifier': bundle,
            'WFSelectedApp': {'BundleIdentifier': bundle, 'Name': name, 'TeamIdentifier': '0000000000'},
        },
    }


def workflow(actions, questions=(), color=255, glyph=59446):
    return {
        'WFWorkflowClientVersion': '1146.14',
        'WFWorkflowMinimumClientVersion': 900,
        'WFWorkflowMinimumClientVersionString': '900',
        'WFWorkflowIcon': {'WFWorkflowIconStartColor': color, 'WFWorkflowIconGlyphNumber': glyph},
        'WFWorkflowImportQuestions': list(questions),
        'WFWorkflowTypes': [],
        'WFWorkflowInputContentItemClasses': [],
        'WFWorkflowOutputContentItemClasses': [],
        'WFWorkflowHasShortcutInputVariables': False,
        'WFQuickActionSurfaces': [],
        'WFWorkflowActions': list(actions),
    }


def build():
    shortcuts = {}

    # 단축어 ① 미니멀 켜기: 집중 모드 '미니멀' 켬 · 끌 때까지
    shortcuts['미니멀 켜기'] = workflow([focus_action(True)], [focus_question(0, '켤')], color=255)

    # 단축어 ② 미니멀 끄기: 텍스트 '해제' → 파일 저장(minimal.txt) → 집중 모드 끔
    t_uuid, t = text_action('해제')
    shortcuts['미니멀 끄기'] = workflow(
        [t, save_file_action(t_uuid), focus_action(False)], [focus_question(2, '끌')], color=4282601983)

    # 앱 열기 단축어 (애플 기본 앱만. 열품타처럼 다른 회사 앱은 폰에서 직접 만들어요)
    apps = [
        ('전화', 'com.apple.mobilephone', '전화'),
        ('카메라', 'com.apple.camera', '카메라'),
        ('알람', 'com.apple.mobiletimer', '시계'),
        ('계산기', 'com.apple.calculator', '계산기'),
        ('지도', 'com.apple.Maps', '지도'),
        ('음악', 'com.apple.Music', '음악'),
    ]
    for title, bundle, app_name in apps:
        shortcuts[title] = workflow([open_app_action(bundle, app_name)], color=463140863)

    UNSIGNED.mkdir(parents=True, exist_ok=True)
    SIGNED.mkdir(exist_ok=True)
    for name, wf in shortcuts.items():
        src = UNSIGNED / f'{name}.shortcut'
        dst = SIGNED / f'{name}.shortcut'
        with open(src, 'wb') as f:
            plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
        r = subprocess.run(['shortcuts', 'sign', '--mode', 'anyone', '--input', str(src), '--output', str(dst)],
                           capture_output=True, text=True)
        ok = r.returncode == 0 and dst.exists()
        print(('서명 완료 ' if ok else '서명 실패 ') + name, (r.stderr or r.stdout).strip())


if __name__ == '__main__':
    build()
