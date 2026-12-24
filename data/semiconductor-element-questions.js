window.BANMYEONPPU_DEVICE_QUESTIONS = [
  {
    "active": true,
    "answer": "",
    "category": "3D 집적·패키징",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 1,
    "jobRole": "소자",
    "keywords": [
      "BSPDN",
      "IR Drop",
      "Routing Congestion",
      "EM 신뢰성",
      "Nano-TSV"
    ],
    "question": "Backside Power Delivery Network(BSPDN)의 개념과 기존 대비 장점을 설명하세요.",
    "shortAnswer": "BSPDN(Backside Power Delivery Network)은 VDD·GND 전원 배선을 칩 뒷면으로 이동하는 차세대 배선 기술입니다. 기존 Front-side PDN은 전원·신호 배선이 금속층을 공유해 집적도 증가 시 IR 드롭이 커지고 라우팅 혼잡이 심화됩니다. BSPDN은 전원 경로를 단축해 IR 드롭을 줄이고, 앞면 금속층을 신호 배선 전용으로 활용합니다. 뒷면에 굵은 전원 배선을 형성해 EM 신뢰성도 향상되며, Nano-TSV로 앞뒤를 연결합니다. 인텔 PowerVia가 2024년 시연에 성공한 대표 사례입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "3D 집적·패키징",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 2,
    "jobRole": "소자",
    "keywords": [
      "TSV Stress",
      "Keep-Out Zone",
      "기생 커패시턴스",
      "열관리",
      "PHY Timing Margin"
    ],
    "question": "HBM(High Bandwidth Memory) 구조에서 소자 설계의 핵심 고려 사항을 설명하세요.",
    "shortAnswer": "HBM 소자 설계의 핵심 고려 사항은 세 가지입니다. 첫째, TSV 주변 Cu 열팽창계수 차이로 발생하는 기계적 응력이 근방 트랜지스터의 Vth·이동도를 변화시키므로 TSV Keep-Out Zone을 설정하여 레이아웃을 배치합니다. 둘째, TSV 기생 커패시턴스(수십~수백 fF)에 의한 신호 지연·크로스토크가 발생하므로 PHY 인터페이스 타이밍 마진 설계에 반드시 반영해야 합니다. 셋째, 다이 적층으로 단위 부피당 발열 밀도가 높아지므로 TSV를 열 전도 경로로도 활용하는 적극적인 열관리 설계가 필수입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "3D 집적·패키징",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 3,
    "jobRole": "소자",
    "keywords": [
      "Monolithic 3D",
      "Thermal Budget",
      "Wafer-To-Wafer Bonding",
      "Alignment",
      "Good Die"
    ],
    "question": "Monolithic 3D Integration과 Wafer-to-Wafer Bonding의 차이점과 기술적 도전을 설명하세요.",
    "shortAnswer": "Monolithic 3D(M3D)는 동일 기판 위에 소자층을 순차 적층하는 방식으로 층간 연결이 수 nm로 매우 조밀합니다. 핵심 도전은 하부 소자 보호를 위해 상부층 공정 온도를 400~500°C 이하로 제한하는 Thermal Budget 제약입니다. Wafer-to-Wafer Bonding(W2W)은 웨이퍼를 각각 독립 최적화한 후 접합하므로 Thermal Budget 문제가 없습니다. 그러나 수 nm 수준의 웨이퍼 전면 정렬 정밀도와 두 웨이퍼 수율의 곱에 의한 Good Die 확보가 W2W의 핵심 과제입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 4,
    "jobRole": "소자",
    "keywords": [
      "PMOS Pull-Up",
      "NMOS Pull-Down",
      "정적 소비 전력",
      "동적 전력",
      "Rail-To-Rail"
    ],
    "question": "CMOS 인버터의 동작 원리와 장점을 설명하세요.",
    "shortAnswer": "CMOS 인버터는 Pull-up 역할의 PMOS와 Pull-down 역할의 NMOS가 드레인을 공통으로 연결한 기본 논리 소자입니다. 입력 Low 시 PMOS On·NMOS Off로 출력이 VDD로 올라가고, 입력 High 시 반대로 동작하여 논리 반전이 이루어집니다. 핵심 장점은 저전력입니다. 정적 상태에서 항상 한 트랜지스터가 Off이므로 관통 전류가 이론적으로 0이어서 정적 소비 전력이 매우 낮습니다. 동적 전력만 부하 커패시턴스 충방전 시 발생하며, 노이즈 마진과 Rail-to-Rail 출력 스윙도 장점입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 5,
    "jobRole": "소자",
    "keywords": [
      "LDD",
      "드레인 전기장 완화",
      "Hot Carrier Injection",
      "Spacer",
      "직렬 저항"
    ],
    "question": "LDD(Lightly Doped Drain) 구조의 필요성을 설명하세요.",
    "shortAnswer": "LDD(Lightly Doped Drain)는 소스/드레인 채널 인접부에 저농도 도핑 영역을 추가한 구조입니다. 기존 구조에서 드레인 근방 고전계로 Hot Carrier가 생성되어 게이트 산화막이나 Si/SiO₂ 계면에 주입되면 Vth 이동과 이동도 저하를 야기하는 HCI 열화가 발생합니다. LDD는 드레인 측 전기장 피크를 저농도 영역으로 분산시켜 최대 전기장을 낮추고 HCI를 효과적으로 억제합니다. Spacer 공정으로 자기 정렬 형성되며, 직렬 저항 증가로 Ion이 다소 감소하는 것이 단점입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 6,
    "jobRole": "소자",
    "keywords": [
      "Dennard Scaling",
      "Moore의 법칙",
      "PPA 개선",
      "누설 전류",
      "3D 소자"
    ],
    "question": "소자 Scaling이란 무엇이며 어떤 이점이 있나요?",
    "shortAnswer": "소자 Scaling은 트랜지스터·배선 크기를 줄여 성능·전력·비용을 동시에 개선하는 핵심 전략입니다. Dennard Scaling에 따르면 치수를 1/k로 축소하면 속도 k배, 집적도 k²배, 소비 전력 1/k² 감소 효과를 얻습니다. 그러나 누설 전류 증가와 전압 한계로 Dennard Scaling이 깨졌고, 현재는 FinFET·GAA 같은 3D 소자 구조, High-K/Metal Gate, EUV 패터닝을 결합한 복합 전략이 필수입니다. Moore의 법칙은 유효하나 구현 방식이 크게 변화하고 있습니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 7,
    "jobRole": "소자",
    "keywords": [
      "Power-Performance-Area Trade-Off",
      "VDD"
    ],
    "question": "소자 면적과 성능, 소비 전력의...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 8,
    "jobRole": "소자",
    "keywords": [
      "Short Channel Effect",
      "Vth Roll-Off"
    ],
    "question": "Short Channel...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 9,
    "jobRole": "소자",
    "keywords": [
      "FinFET",
      "Electrostatic Control"
    ],
    "question": "FinFET 구조의 장점과...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 10,
    "jobRole": "소자",
    "keywords": [
      "GAA",
      "Nanosheet"
    ],
    "question": "GAA(Gate-All-Aro...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 11,
    "jobRole": "소자",
    "keywords": [
      "High-K",
      "Metal Gate"
    ],
    "question": "High-K/Metal...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 12,
    "jobRole": "소자",
    "keywords": [
      "Strain Engineering",
      "Tensile Strain"
    ],
    "question": "Strain Engineeri...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 13,
    "jobRole": "소자",
    "keywords": [
      "Punch-Through",
      "공핍층 연결"
    ],
    "question": "Punch-through...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 14,
    "jobRole": "소자",
    "keywords": [
      "Multi-Vth",
      "HVT"
    ],
    "question": "Multi-Vth(다중...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 15,
    "jobRole": "소자",
    "keywords": [
      "Gate Length",
      "SCE"
    ],
    "question": "Gate Length 축소 시...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 16,
    "jobRole": "소자",
    "keywords": [
      "Metal Gate",
      "Poly Depletion"
    ],
    "question": "Poly-Silicon...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 17,
    "jobRole": "소자",
    "keywords": [
      "Nanosheet Width",
      "Ion"
    ],
    "question": "3nm 이하 GAA 공정에서...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 18,
    "jobRole": "소자",
    "keywords": [
      "Fin Width",
      "Fin Height"
    ],
    "question": "FinFET에서 Fin...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "CMOS 구조·Scaling",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 19,
    "jobRole": "소자",
    "keywords": [
      "PPA",
      "Ion 증가"
    ],
    "question": "PPA(Power, Perfo...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "Layout·설계 검증",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 20,
    "jobRole": "소자",
    "keywords": [
      "Layout Design Rule",
      "Minimum Width",
      "Space",
      "Enclosure",
      "제조 마진"
    ],
    "question": "Layout Design Rule(LDR)이란 무엇이며 왜 중요한가요?",
    "shortAnswer": "LDR(Layout Design Rule)은 반도체 공정에서 제조 가능한 최소 치수와 간격을 규정하는 규칙으로, 공정 변동성에서도 소자가 정상 동작하도록 마진을 제공합니다. 포토리소그래피 해상도 한계, 식각 균일도, Overlay 오차, 박막 두께 변동 등이 복합 반영됩니다. 주요 항목은 최소 폭(Minimum Width), 최소 간격(Space), 최소 오버랩(Enclosure), 최소 면적(Area) 등입니다. LDR 위반 시 단선·단락·소자 불량이 발생하며, 첨단 노드로 갈수록 Rule 수가 기하급수적으로 증가합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "Layout·설계 검증",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 21,
    "jobRole": "소자",
    "keywords": [
      "DRC",
      "LVS",
      "제조 가능성",
      "넷리스트 일치",
      "Tape-Out"
    ],
    "question": "DRC(Design Rule Check)와 LVS(Layout vs Schematic)의 차이점은?",
    "shortAnswer": "DRC(Design Rule Check)는 레이아웃이 파운드리 제조 규칙(최소 폭·간격·면적 등)을 준수하는지 확인하는 검사로, 제조 가능성을 보장합니다. LVS(Layout vs Schematic)는 레이아웃에서 추출한 넷리스트가 회로 Schematic의 연결관계와 일치하는지 검증하는 검사로, 기능적 정확성을 보장합니다. DRC는 공정 관점, LVS는 회로 관점의 검증입니다. 테이프아웃 전 두 검사를 모두 통과해야 하며, Cadence Virtuoso·Synopsys IC Validator 등 EDA 툴로 자동화됩니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "Layout·설계 검증",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 22,
    "jobRole": "소자",
    "keywords": [
      "Well Proximity Effect",
      "Well Edge",
      "이온 산란",
      "Vth 변동",
      "SPICE Model"
    ],
    "question": "Well Proximity Effect(WPE)란 무엇이며 어떻게 보정하나요?",
    "shortAnswer": "WPE(Well Proximity Effect)는 Well 이온 주입 시 포토레지스트 엣지에서 이온이 산란되어 Well 경계 근처의 실리콘에 추가 도핑이 발생하고, 그 위치 트랜지스터의 Vth가 레이아웃 위치에 따라 달라지는 현상입니다. Well 엣지에 가까울수록 Vth가 높아집니다. 보정 방법으로는 Well 엣지와의 거리를 변수로 하는 WPE 파라미터를 SPICE 모델에 포함시킵니다. 또한 레이아웃 단계에서 Well 경계와 소자 간 최소 이격 거리를 설계 규칙으로 엄격히 관리하여 Mismatch를 억제합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "Layout·설계 검증",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 23,
    "jobRole": "소자",
    "keywords": [
      "Layout-Dependent Effect",
      "STI Stress"
    ],
    "question": "Layout-Dependent...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 24,
    "jobRole": "소자",
    "keywords": [
      "Thermal Oxidation",
      "Dry Oxidation",
      "Wet Oxidation",
      "SiO₂",
      "Deal-Grove Model"
    ],
    "question": "Oxidation(산화) 공정의 목적과 종류(Dry/Wet)를 설명하세요.",
    "shortAnswer": "열산화(Thermal Oxidation)는 고온에서 Si 표면을 산화시켜 SiO₂를 형성하는 공정으로, Gate Oxide·소자 분리막·이온 주입 스크린으로 활용됩니다. Dry Oxidation은 순수 O₂를 사용하여 성장 속도가 느리지만 산화막 밀도가 높고 품질이 우수해 게이트 산화막에 사용합니다. Wet Oxidation은 수증기(H₂O)를 사용해 성장 속도가 빠르고 두꺼운 막 형성에 유리하나 밀도가 낮습니다. Deal-Grove 모델로 성장 속도를 예측하며, 초기 표면 반응 제한 구간과 확산 제한 구간으로 나뉩니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 25,
    "jobRole": "소자",
    "keywords": [
      "Ion Implantation",
      "Dose",
      "Projected Range",
      "Doping",
      "RTA"
    ],
    "question": "이온 주입(Ion Implantation) 공정의 원리와 목적을 설명하세요.",
    "shortAnswer": "이온 주입(Ion Implantation)은 불순물 이온(B, P, As 등)을 고에너지로 가속하여 웨이퍼에 정밀 도핑하는 공정입니다. 가속 에너지로 침투 깊이(Rp)를 제어하고, Dose(이온 수/cm²)로 도핑 농도를 조절합니다. 확산 공정 대비 도핑 깊이와 농도를 독립적으로 정밀 제어할 수 있고, 저온 공정이 가능하며, 마스크 자기 정렬이 용이한 장점이 있습니다. 주입 후 격자 손상 복구와 도펀트의 전기적 활성화를 위해 RTA(Rapid Thermal Annealing)가 반드시 필요합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 26,
    "jobRole": "소자",
    "keywords": [
      "CMP",
      "Slurry",
      "Global Planarization",
      "STI 평탄화",
      "Cu Damascene"
    ],
    "question": "CMP(Chemical Mechanical Planarization) 공정의 목적을 설명하세요.",
    "shortAnswer": "CMP(Chemical Mechanical Planarization)는 화학적 작용과 기계적 연마를 결합하여 웨이퍼 표면을 전역(Global)으로 평탄화하는 공정입니다. 슬러리(나노 연마 입자+산화제)를 공급하며 패드 위에서 웨이퍼를 회전시켜 표면 볼록부를 우선적으로 제거합니다. 주요 용도는 STI 산화막 평탄화, 층간 절연막(ILD) 평탄화, Cu Damascene 배선 형성입니다. 평탄한 표면은 다음 리소그래피의 초점 깊이(DOF) 확보와 배선 균일성을 보장하므로 다층 배선 공정에서 필수적입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 27,
    "jobRole": "소자",
    "keywords": [
      "Dry Etch",
      "Wet Etch"
    ],
    "question": "Etching에서 Dry...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 28,
    "jobRole": "소자",
    "keywords": [
      "Annealing",
      "Dopant Activation"
    ],
    "question": "반도체 공정에서 Anneali...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 29,
    "jobRole": "소자",
    "keywords": [
      "Czochralski",
      "단결정 실리콘"
    ],
    "question": "Wafer의 결정 구조(단결정...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 30,
    "jobRole": "소자",
    "keywords": [
      "STI",
      "Trench Etch"
    ],
    "question": "STI(Shallow...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 31,
    "jobRole": "소자",
    "keywords": [
      "Contamination",
      "Particle"
    ],
    "question": "반도체 공정에서 Contami...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 32,
    "jobRole": "소자",
    "keywords": [
      "Shallow Junction",
      "저에너지 Implant"
    ],
    "question": "Shallow Junction...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 33,
    "jobRole": "소자",
    "keywords": [
      "Spacer",
      "LDD"
    ],
    "question": "Spacer 공정의 목적과...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 34,
    "jobRole": "소자",
    "keywords": [
      "Thermal Budget",
      "Dopant Diffusion"
    ],
    "question": "반도체 공정에서 Thermal...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "단위 공정·공정 통합",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 35,
    "jobRole": "소자",
    "keywords": [
      "SAC",
      "Self-Aligned Contact"
    ],
    "question": "Self-Aligned...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "리소그래피·패터닝",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 36,
    "jobRole": "소자",
    "keywords": [
      "Photolithography",
      "Photoresist Coating",
      "Exposure",
      "Development",
      "PR Strip"
    ],
    "question": "반도체 공정에서 Photolithography의 기본 단계를 설명하세요.",
    "shortAnswer": "포토리소그래피는 회로 패턴을 웨이퍼에 전사하는 핵심 공정으로 세 단계로 구성됩니다. 첫째, PR 도포: 스핀 코팅으로 포토레지스트를 균일하게 도포하고 소프트 베이크로 용매를 제거합니다. 둘째, 노광: 광원을 레티클을 통해 조사하여 PR에 마스크 패턴을 전사합니다. Positive PR은 노광 부위가 현상액에 용해됩니다. 셋째, 현상: 현상액으로 노광된 PR 영역을 선택적으로 제거하여 패턴을 완성합니다. 이후 PR을 마스크로 식각·이온 주입을 수행하고 최종적으로 PR 스트립으로 레지스트를 제거합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "리소그래피·패터닝",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 37,
    "jobRole": "소자",
    "keywords": [
      "OPC",
      "Optical Proximity Effect",
      "Iso-Dense Bias",
      "Rule-Based OPC",
      "Model-Based OPC"
    ],
    "question": "OPC(Optical Proximity Correction)의 필요성과 원리를 설명하세요.",
    "shortAnswer": "OPC(Optical Proximity Correction)는 빛의 회절·간섭으로 마스크 패턴이 웨이퍼에 왜곡 전사되는 광학 근접 효과를 보상하기 위해 마스크 패턴을 사전에 수정하는 기술입니다. 주요 왜곡으로 고립·밀집 라인의 선폭 차이(Iso-Dense Bias), 코너 라운딩, 라인 끝단 단축이 있습니다. 보정 방법은 Rule-Based OPC(단순 보정 규칙)와 Model-Based OPC(공정 시뮬레이션 기반 정밀 보정)로 나뉩니다. OPC 적용 후 마스크 패턴 복잡도가 높아지고 마스크 제작 비용이 크게 증가합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "리소그래피·패터닝",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 38,
    "jobRole": "소자",
    "keywords": [
      "EUV",
      "13.5nm",
      "Single Patterning",
      "Overlay 감소",
      "Shot Noise"
    ],
    "question": "EUV(Extreme Ultraviolet) Lithography의 원리와 ArF 대비 장점을 설명하세요.",
    "shortAnswer": "EUV(Extreme Ultraviolet) 리소그래피는 13.5nm 파장을 광원으로 사용하는 최첨단 노광 기술입니다. ArF(193nm) 대비 파장이 약 14배 짧아 해상도가 대폭 향상됩니다. ArF에서 7nm 패턴을 위해 필요한 SAQP 4중 패터닝을 EUV 단일 노광으로 대체해 공정 단계를 크게 줄이고 Overlay 오차를 감소시킵니다. 단, 광자 수 부족으로 인한 Shot Noise에 의한 LER 악화, EUV 마스크 결함 관리, 고출력 광원(250W 이상) 안정성 확보가 핵심 과제입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "리소그래피·패터닝",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 39,
    "jobRole": "소자",
    "keywords": [
      "Overlay Error",
      "Gate-Contact Short"
    ],
    "question": "Overlay 오차가 소자...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "리소그래피·패터닝",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 40,
    "jobRole": "소자",
    "keywords": [
      "Line Edge Roughness",
      "Shot Noise"
    ],
    "question": "Line Edge Roughn...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "리소그래피·패터닝",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 41,
    "jobRole": "소자",
    "keywords": [
      "SADP",
      "SAQP"
    ],
    "question": "멀티 패터닝(SADP...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 42,
    "jobRole": "소자",
    "keywords": [
      "DRAM 1T-1C",
      "Refresh",
      "NAND Flash",
      "FN Tunneling",
      "Endurance"
    ],
    "question": "DRAM과 NAND Flash의 기본 구조와 동작 방식 차이를 설명하세요.",
    "shortAnswer": "DRAM은 트랜지스터 1개+커패시터 1개(1T-1C) 구조로, 커패시터 전하량으로 데이터를 저장합니다. 누설 전류로 전하가 소실되므로 수십 ms 주기의 Refresh가 필수인 휘발성 메모리이며, 빠른 읽기·쓰기 속도가 특징입니다. NAND Flash는 플로팅 게이트에 전자 주입·방출로 데이터를 저장하는 비휘발성 메모리입니다. FN 터널링으로 Program·Erase하며 전원이 없어도 데이터가 유지됩니다. DRAM 대비 속도가 느리고 P/E 사이클 반복에 따른 Endurance 제한이 명확히 존재합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 43,
    "jobRole": "소자",
    "keywords": [
      "6T SRAM",
      "Cross-Coupled Inverter",
      "Word Line",
      "Read Disturb",
      "Sense Amplifier"
    ],
    "question": "SRAM Bit-cell의 6T 구조와 Read/Write 동작 메커니즘을 설명하세요.",
    "shortAnswer": "SRAM 6T 비트셀은 크로스 커플된 CMOS 인버터 2개(PU PMOS×2, PD NMOS×2)와 액세스 트랜지스터(PG NMOS×2)로 구성됩니다. 읽기(Read): WL을 High로 활성화하면 BL·BLB에 작은 차동 전압이 발생하고 Sense Amplifier가 이를 증폭합니다. PG와 PD의 전압 분배로 Q 노드 전압이 내려가는 Read Disturb가 핵심 설계 제약입니다. 쓰기(Write): BL을 강제로 구동하여 PG를 통해 Q 노드 전압을 원하는 값으로 반전시켜 래치 상태를 변경합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 44,
    "jobRole": "소자",
    "keywords": [
      "Static Noise Margin",
      "Butterfly Curve",
      "Beta Ratio",
      "Vth Variability",
      "VDD"
    ],
    "question": "SRAM의 Static Noise Margin(SNM)이란 무엇이며 어떻게 개선하나요?",
    "shortAnswer": "SNM(Static Noise Margin)은 SRAM 셀이 데이터를 안정적으로 유지할 수 있는 최대 노이즈 내성 지표입니다. 두 인버터의 VTC를 동시에 그린 Butterfly Curve에서 두 루프에 내접하는 최대 정사각형 한 변의 길이로 정의됩니다. SNM이 클수록 노이즈에 강합니다. 개선 방법으로는 PU PMOS를 약하게(폭 축소), PD NMOS를 강하게(폭 확대) 설계하여 Beta ratio를 높입니다. Vth 변동성(RDF) 감소와 VDD 증가, 낮은 Subthreshold Swing도 SNM 향상에 기여합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 45,
    "jobRole": "소자",
    "keywords": [
      "Retention Time",
      "Refresh"
    ],
    "question": "DRAM의 Refresh 특성과...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 46,
    "jobRole": "소자",
    "keywords": [
      "Buried Word Line",
      "Saddle-Fin"
    ],
    "question": "Buried Word...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 47,
    "jobRole": "소자",
    "keywords": [
      "Vth Distribution",
      "Program/Erase"
    ],
    "question": "NAND Flash의...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 48,
    "jobRole": "소자",
    "keywords": [
      "Sense Amplifier",
      "Differential Signal"
    ],
    "question": "Sense Amplifier의...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 49,
    "jobRole": "소자",
    "keywords": [
      "Capacitor Scaling",
      "3D Capacitor"
    ],
    "question": "DRAM Capacitor...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 50,
    "jobRole": "소자",
    "keywords": [
      "SRAM Vmin",
      "Vth Mismatch"
    ],
    "question": "SRAM Bit-cell의...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 51,
    "jobRole": "소자",
    "keywords": [
      "Negative Word Line",
      "Ioff 감소"
    ],
    "question": "Negative Word...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 52,
    "jobRole": "소자",
    "keywords": [
      "V-NAND",
      "Poly-Si Channel"
    ],
    "question": "NAND Flash의 3D...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 53,
    "jobRole": "소자",
    "keywords": [
      "Saddle-Fin",
      "Buried Word Line"
    ],
    "question": "DRAM의 Cell Trans...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "메모리 소자",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 54,
    "jobRole": "소자",
    "keywords": [
      "STT-MRAM",
      "PCRAM"
    ],
    "question": "차세대 메모리(MRAM...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "박막·배선·접촉",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 55,
    "jobRole": "소자",
    "keywords": [
      "CVD",
      "PVD",
      "스텝 커버리지",
      "Sputtering",
      "Barrier Metal"
    ],
    "question": "CVD(Chemical Vapor Deposition)와 PVD(Physical Vapor Deposition)의 차이점은?",
    "shortAnswer": "CVD와 PVD는 박막 형성의 두 핵심 방식입니다. CVD는 반응성 가스 전구체의 화학 반응으로 박막을 형성합니다. 스텝 커버리지(Step Coverage)가 우수해 깊은 트렌치·Via 내부도 균일하게 채울 수 있어 절연막·폴리실리콘·질화막 등 다양한 박막 형성에 사용됩니다. PVD는 스퍼터링 등 물리적 방법으로 타겟 원자를 날려 박막을 증착합니다. 스텝 커버리지가 낮아 고종횡비 구조에 불리하지만, Al·TiN·Cu Seed Layer 및 Barrier Metal 등 금속 박막 형성에 주로 활용됩니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "박막·배선·접촉",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 56,
    "jobRole": "소자",
    "keywords": [
      "Silicide",
      "Salicide",
      "Contact Resistance",
      "NiSi",
      "Selective Wet Etch"
    ],
    "question": "Silicide 공정의 목적과 대표적인 재료(TiSi2, CoSi2, NiSi)를 설명하세요.",
    "shortAnswer": "Silicide는 금속과 실리콘의 반응으로 형성되는 금속-실리콘 화합물로, Salicide(자기 정렬) 공정을 통해 소스/드레인·게이트의 접촉 저항을 낮추고 RC 지연을 감소시킵니다. 재료별 특성: TiSi₂는 저저항이나 미세화 시 C49→C54 상변화가 어렵습니다. CoSi₂는 0.25~0.13μm 노드에서 사용됩니다. NiSi는 저온 형성(400°C)과 낮은 비저항으로 90nm 이하 표준이며 얕은 접합 소자에 유리합니다. 미반응 금속을 선택적 Wet Etch로 제거하여 자기 정렬이 완성됩니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "박막·배선·접촉",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 57,
    "jobRole": "소자",
    "keywords": [
      "Barrier Metal",
      "Cu Diffusion"
    ],
    "question": "Metal Interconne...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "박막·배선·접촉",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 58,
    "jobRole": "소자",
    "keywords": [
      "스텝 커버리지",
      "Aspect Ratio",
      "PVD",
      "CVD",
      "ALD"
    ],
    "question": "반도체 공정에서 Deposition과 Etch의 스텝 커버리지(Step Coverage)란 무엇인가요?",
    "shortAnswer": "스텝 커버리지(Step Coverage)는 단차 구조에서 상부 평탄면 대비 측벽과 하부의 박막 두께 비율(%)입니다. PVD(스퍼터링)는 타겟 원자가 직진성으로 날아와 측벽·하부 증착이 불균일하여 스텝 커버리지가 낮습니다. 고종횡비 구조에서 입구가 먼저 막히는 Overhang 문제가 발생합니다. CVD는 가스가 모든 방향에서 표면에 도달하여 스텝 커버리지가 우수합니다. ALD는 자기포화 표면 반응으로 100% 스텝 커버리지를 달성하여 극박막 균일 증착과 고종횡비 구조의 완전한 충진 공정에 가장 적합합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "박막·배선·접촉",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 59,
    "jobRole": "소자",
    "keywords": [
      "Contact Resistance",
      "Via Resistance"
    ],
    "question": "Contact/Via 저항이...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 60,
    "jobRole": "소자",
    "keywords": [
      "MOSFET",
      "Threshold Voltage",
      "Channel",
      "Drain Current",
      "Saturation"
    ],
    "question": "MOSFET의 동작 원리를 설명하세요. (Threshold Voltage, Channel, Drain Current)",
    "shortAnswer": "MOSFET은 게이트 전압으로 소스-드레인 간 채널 형성을 제어하는 반도체 소자입니다. P형 기판에서 게이트 전압이 문턱전압(Vth)을 초과하면 표면에 전자 반전층(채널)이 형성됩니다. 드레인 전압을 인가하면 소스에서 드레인으로 전자가 이동하며 Drain Current가 흐릅니다. 선형 영역에서 Id는 Vds에 비례하고, 핀치오프 이후 포화 영역에서는 (Vgs-Vth)²에 비례합니다. 게이트 전압으로 전류 크기를 제어하는 전압 구동 소자이며, 현대 디지털·아날로그 집적회로에서 가장 기본이 되는 소자입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 61,
    "jobRole": "소자",
    "keywords": [
      "N-Type",
      "P-Type",
      "Donor",
      "Acceptor",
      "Fermi Level"
    ],
    "question": "N-type과 P-type 반도체의 차이점은 무엇인가요?",
    "shortAnswer": "N형 반도체는 5가 원소(P, As)를 도핑하여 자유 전자가 다수 캐리어인 반도체입니다. 도너 원자가 여분의 전자를 제공하고 페르미 준위가 전도대 근처에 위치합니다. P형 반도체는 3가 원소(B)를 도핑하여 정공이 다수 캐리어인 반도체입니다. 억셉터 원자가 정공을 생성하고 페르미 준위가 가전자대 근처에 위치합니다. CMOS 회로에서 NMOS는 P형 기판(또는 P-well)에, PMOS는 N-well에 각각 형성됩니다. 두 타입 반도체의 전기 전도도는 도핑 농도와 캐리어 이동도에 각각 정비례합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 62,
    "jobRole": "소자",
    "keywords": [
      "PN Junction",
      "Depletion Region",
      "Forward Bias",
      "Reverse Bias",
      "Breakdown"
    ],
    "question": "PN 접합 다이오드의 순방향/역방향 바이어스 동작을 설명하세요.",
    "shortAnswer": "PN 접합 다이오드는 P형과 N형 반도체 접합 계면에 공핍층과 내부 전위 장벽(Vbi)이 형성됩니다. 순방향 바이어스(P에 양전압)에서는 공핍층이 좁아지고 장벽이 낮아져 다수 캐리어가 확산하며, Shockley 방정식 I = I₀(e^(qV/kT)-1)에 따라 전류가 지수적으로 증가합니다. 역방향 바이어스에서는 공핍층이 넓어지고 장벽이 높아져 소수 캐리어에 의한 매우 작은 역포화 전류만 흐릅니다. 역방향 항복 전압 이상에서는 캐리어 증배(Avalanche) 또는 제너(Zener) 터널링 항복이 발생합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 63,
    "jobRole": "소자",
    "keywords": [
      "Doping Concentration",
      "Vth"
    ],
    "question": "반도체 소자에서 Doping...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 64,
    "jobRole": "소자",
    "keywords": [
      "Threshold Voltage",
      "Flat-Band Voltage"
    ],
    "question": "Threshold Voltag...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 65,
    "jobRole": "소자",
    "keywords": [
      "Subthreshold Swing",
      "Boltzmann Limit"
    ],
    "question": "Subthreshold...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 66,
    "jobRole": "소자",
    "keywords": [
      "Leakage Current",
      "Subthreshold Leakage"
    ],
    "question": "반도체에서 Leakage...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 67,
    "jobRole": "소자",
    "keywords": [
      "Gate Oxide",
      "Cox"
    ],
    "question": "Gate Oxide의 역할과...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 68,
    "jobRole": "소자",
    "keywords": [
      "Mobility",
      "Electron Mobility"
    ],
    "question": "Mobility(이동도)란...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 69,
    "jobRole": "소자",
    "keywords": [
      "Well Structure",
      "N-Well"
    ],
    "question": "Well(N-well...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 70,
    "jobRole": "소자",
    "keywords": [
      "Body Effect",
      "Vsb"
    ],
    "question": "Body Effect(기판...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 71,
    "jobRole": "소자",
    "keywords": [
      "Device Mismatch",
      "RDF"
    ],
    "question": "소자 Mismatch의 원인과...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 72,
    "jobRole": "소자",
    "keywords": [
      "Quantum Tunneling",
      "Gate Oxide Tunneling"
    ],
    "question": "Quantum Tunnelin...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 73,
    "jobRole": "소자",
    "keywords": [
      "RDF",
      "Poisson Distribution"
    ],
    "question": "RDF(Random Dopant...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "소자 기초·전기 특성",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 74,
    "jobRole": "소자",
    "keywords": [
      "Variability",
      "Systematic Variability"
    ],
    "question": "반도체 소자에서 Variabi...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "수율·공정 최적화",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 75,
    "jobRole": "소자",
    "keywords": [
      "Yield",
      "Defect Density",
      "Process Window",
      "SPC",
      "Defect Analysis"
    ],
    "question": "수율(Yield) 향상을 위한 공정 최적화 방법을 설명하세요.",
    "shortAnswer": "수율 향상을 위한 공정 최적화 방법입니다. Yield 모델: Y = exp(-D₀A)에서 결함 밀도(D₀)와 칩 면적(A)이 핵심입니다. 첫째, 결함 밀도 감소: 오염 관리(클린룸·세정), 장비 안정성 향상, 파티클 모니터링을 강화합니다. 둘째, 공정 윈도우 확보: DOE로 최적 조건을 찾아 CPK ≥ 1.67을 달성합니다. 셋째, SPC(Statistical Process Control)로 공정 이상을 조기에 감지합니다. 넷째, 결함 분류·원인 분석(FDA)으로 재발 방지 대책을 적극 수립합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "수율·공정 최적화",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 76,
    "jobRole": "소자",
    "keywords": [
      "DOE",
      "Full Factorial",
      "Fractional Factorial",
      "RSM",
      "Interaction Effect"
    ],
    "question": "DOE(Design of Experiment)를 활용한 공정 최적화 방법을 설명하세요.",
    "shortAnswer": "DOE(Design of Experiment)는 다수 공정 변수를 동시에 체계적으로 변화시켜 각 인자의 주효과와 교호작용을 효율적으로 파악하는 통계적 실험 계획법입니다. Full Factorial DOE는 모든 조합을 실험하며, 인자 수 증가 시 실험 수가 기하급수적으로 늘어나 비효율적입니다. Fractional Factorial DOE는 일부 조합만 선택해 효율을 높입니다. Response Surface Method(RSM)는 2차 곡면 모델로 최적 조건을 탐색합니다. 반도체에서 공정 파라미터와 수율·CD 간 관계 최적화에 활용됩니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "수율·공정 최적화",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 77,
    "jobRole": "소자",
    "keywords": [
      "CPK",
      "USL/LSL",
      "3σ",
      "SPC",
      "산포 감소"
    ],
    "question": "반도체 공정에서 CPK(Process Capability Index)의 의미와 활용 방법은?",
    "shortAnswer": "CPK(Process Capability Index)는 공정이 규격을 얼마나 여유 있게 만족하는지 나타내는 지표입니다. CPK = min[(USL-μ)/3σ, (μ-LSL)/3σ]로 정의하며 평균 편심을 반영합니다. CPK=1이면 불량률 약 0.27%, 1.33이면 64ppm, 1.67이면 0.57ppm입니다. 반도체 공정에서는 CPK ≥ 1.67을 목표로 합니다. 활용 방법으로 SPC 차트와 함께 공정 모니터링에 사용하고, CPK < 1.33 이하 공정에 원인 분석 후 공정 중심 이동(μ 조정)이나 산포 감소(σ 최소화)로 개선합니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "입문",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 78,
    "jobRole": "소자",
    "keywords": [
      "ESD",
      "Gate Oxide Breakdown",
      "Joule Heating",
      "HBM/MM/CDM",
      "Protection Circuit"
    ],
    "question": "ESD(Electrostatic Discharge)란 무엇이며 반도체 소자에 어떤 영향을 미치나요?",
    "shortAnswer": "ESD(Electrostatic Discharge)는 서로 다른 전위의 두 물체 접촉·근접 시 발생하는 급격한 전하 이동으로, 수 ns 내에 수 A의 과전류가 흘러 소자를 손상시킵니다. 손상 메커니즘은 세 가지입니다. 첫째, Gate Oxide 파괴: 과전압으로 얇은 산화막이 절연 파괴됩니다. 둘째, Junction 손상: 과전류에 의한 Joule Heating으로 접합이 열 파괴됩니다. 셋째, 금속 배선 용단입니다. ESD 평가 모델로 HBM·MM·CDM이 있으며, 칩 설계 시 I/O 핀에 보호 회로 삽입이 필수입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 79,
    "jobRole": "소자",
    "keywords": [
      "HCI",
      "Hot Carrier Injection",
      "Drain Electric Field",
      "Vth Shift",
      "LDD"
    ],
    "question": "Hot Carrier Injection(HCI) 현상과 소자 신뢰성에 미치는 영향을 설명하세요.",
    "shortAnswer": "HCI(Hot Carrier Injection)은 MOSFET 채널 고전계에서 캐리어가 충분한 에너지를 얻어 게이트 산화막이나 Si/SiO₂ 계면에 주입·트랩화되는 현상입니다. 주로 NMOS 포화 영역 드레인 근방에서 발생하며, 전자가 산화막에 주입되거나 계면 트랩을 생성하면 Vth 증가·Gm 감소·Ion 감소가 나타납니다. 열화는 스트레스 시간의 n승 Power Law를 따릅니다. 억제 방법으로는 LDD 구조로 드레인 전기장을 분산시키고, 공급 전압(VDD)을 낮추는 것이 가장 효과적으로 알려져 있습니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 80,
    "jobRole": "소자",
    "keywords": [
      "NBTI",
      "PMOS"
    ],
    "question": "NBTI(Negative...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 81,
    "jobRole": "소자",
    "keywords": [
      "TDDB",
      "Dielectric Breakdown"
    ],
    "question": "TDDB(Time-Depend...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 82,
    "jobRole": "소자",
    "keywords": [
      "Electromigration",
      "Current Density"
    ],
    "question": "EM(Electromigrat...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 83,
    "jobRole": "소자",
    "keywords": [
      "Latch-Up",
      "PNPN Thyristor"
    ],
    "question": "Latch-up 현상의...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 84,
    "jobRole": "소자",
    "keywords": [
      "ESD Protection",
      "Diode Clamp"
    ],
    "question": "ESD 보호 회로(Protec...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 85,
    "jobRole": "소자",
    "keywords": [
      "HCI",
      "NBTI"
    ],
    "question": "Reliability 평가...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "신뢰성·ESD",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 86,
    "jobRole": "소자",
    "keywords": [
      "Aging Model",
      "BTI"
    ],
    "question": "소자 Aging 모델링(BTI...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "차세대 소자·소재",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 87,
    "jobRole": "소자",
    "keywords": [
      "NC-FET",
      "Negative Capacitance",
      "Ferroelectric",
      "Subthreshold Swing",
      "HZO"
    ],
    "question": "Negative Capacitance FET(NC-FET)의 개념과 기존 MOSFET 대비 장점은?",
    "shortAnswer": "NC-FET(Negative Capacitance FET)은 강유전체 게이트 절연막의 음의 커패시턴스 특성을 활용해 Subthreshold Swing이 실온 한계(60mV/dec)를 극복하는 차세대 트랜지스터입니다. 강유전체와 일반 유전체를 직렬 연결하면 내부 전압 증폭 효과로 게이트 전압이 채널 전위를 더 민감하게 변화시켜 SS < 60mV/dec를 달성합니다. CMOS 공정과 호환되는 HfZrO₂(HZO) 강유전체가 주목받습니다. 강유전체 분극 히스테리시스 제거와 소자 균일성 확보가 주요 과제입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "차세대 소자·소재",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 88,
    "jobRole": "소자",
    "keywords": [
      "2D Semiconductor",
      "MoS₂",
      "TMD",
      "Contact Resistance",
      "Large-Area Growth"
    ],
    "question": "2D 반도체 소재(MoS2 등)의 트랜지스터 적용 가능성과 한계를 설명하세요.",
    "shortAnswer": "2D 반도체(MoS₂, WSe₂ 등 TMD)는 원자 한 층 두께의 채널로 극한 Scaling에서 Si 한계를 극복하는 후보 소재입니다. 장점으로 단층 두께(~0.65nm)의 극박 채널로 Lgate 1~2nm에서도 SCE 억제가 가능하고, 직접 밴드갭으로 적절한 Ioff 달성이 유리합니다. 한계로는 고품질 대면적 단층 성장이 어렵고, 금속-반도체 접촉 저항이 Si 대비 크게 높으며 이동도가 낮습니다. 현재 연구 단계로 상용 양산 적용까지 해결해야 할 공정 통합 과제가 아직 상당히 많이 남아 있습니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "차세대 소자·소재",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 89,
    "jobRole": "소자",
    "keywords": [
      "CFET",
      "Vertical Stacking"
    ],
    "question": "CFET(Complementa...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "차세대 소자·소재",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 90,
    "jobRole": "소자",
    "keywords": [
      "Ferroelectric HfO₂",
      "FeFET"
    ],
    "question": "Ferroelectric...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "차세대 소자·소재",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 91,
    "jobRole": "소자",
    "keywords": [
      "Si/SiGe Channel",
      "Compressive Strain"
    ],
    "question": "Si/SiGe 채널 소재의...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "차세대 소자·소재",
    "difficulty": "심화",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 92,
    "jobRole": "소자",
    "keywords": [
      "EOT Scaling",
      "High-K"
    ],
    "question": "게이트 유전체에서 EOT(Eq...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  },
  {
    "active": true,
    "answer": "",
    "category": "특성 측정·Simulation",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 93,
    "jobRole": "소자",
    "keywords": [
      "SPICE",
      "DC Analysis",
      "AC Analysis",
      "Transient Analysis",
      "PDK"
    ],
    "question": "SPICE Simulation의 목적과 활용 방법을 설명하세요.",
    "shortAnswer": "SPICE는 반도체 소자와 회로의 전기적 동작을 컴퓨터로 시뮬레이션하는 표준 도구입니다. 주요 분석 모드는 DC(동작점·Id-Vg 특성), AC(주파수 응답), Transient(스위칭 속도·전력)입니다. 소자 모델로 BSIM4, BSIM-CMG(FinFET/GAA) 등을 사용합니다. 활용 분야로는 회로 설계 검증·PPA 최적화·신뢰성 평가(Aging 모델 적용)·공정 코너 분석(SS/FF/SF/FS)이 있습니다. 파운드리가 제공하는 PDK(Process Design Kit) 내 SPICE 모델을 사용하며, 제품 설계의 첫 번째 검증 단계입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "특성 측정·Simulation",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 94,
    "jobRole": "소자",
    "keywords": [
      "TCAD",
      "Process Simulation",
      "Device Simulation",
      "Poisson Equation",
      "Quantum Effect"
    ],
    "question": "TCAD(Technology Computer-Aided Design) Simulation의 활용 목적과 한계를 설명하세요.",
    "shortAnswer": "TCAD는 반도체 공정과 소자 동작을 수치 시뮬레이션으로 예측하는 도구입니다. 크게 두 부분입니다. Process Simulation: 이온 주입·확산·산화·식각·증착 순서를 시뮬레이션하여 3D 도핑 프로파일과 소자 구조를 생성합니다. Device Simulation: Poisson·드리프트-확산 방정식으로 Id-Vg·Id-Vd 특성을 예측합니다. 활용으로 실험 전 소자 구조 탐색, 공정 파라미터 최적화, SCE·신뢰성 메커니즘 분석이 가능합니다. 한계로는 긴 계산 시간과 나노 소자에서 양자 효과·원자 스케일 현상 모델링 정확도가 과제입니다.",
    "isFree": true,
    "hasFullAnswer": true,
    "questionMasked": false
  },
  {
    "active": true,
    "answer": "",
    "category": "특성 측정·Simulation",
    "difficulty": "실전",
    "estimatedAnswerMinutes": 2,
    "group": "other",
    "id": 95,
    "jobRole": "소자",
    "keywords": [
      "Id-Vg",
      "Id-Vd"
    ],
    "question": "소자 특성 측정에서 Id-Vg...",
    "shortAnswer": "",
    "isFree": false,
    "hasFullAnswer": true,
    "questionMasked": true
  }
];
