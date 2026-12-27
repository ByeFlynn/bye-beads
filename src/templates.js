// 字母对应公共色卡的下标，句点留空，不会消耗豆子。
const codes = 'KCRPOYGMTBVLDWIHFJEN'
export const templates = []

// 用逐行像素图生成独立的二维数组，四边预留一格给小朋友续画。
function add(id, name, category, rows) {
  const lines = rows.trim().split(/\s+/)
  const w = Math.max(...lines.map(line => line.length))
  const blank = () => Array(w + 2).fill(null)
  const grid = [blank(), ...lines.map(line => {
    const cells = blank()
    for (let i = 0; i < line.length; i++) {
      if (line[i] !== '.') cells[i + 1] = codes.indexOf(line[i])
    }
    return cells
  }), blank()]
  templates.push({ id: 'kit-' + id, name, category, grid, source: '乐园图纸', author: '拼豆乐园', tags: [category] })
}

add('kitty','橘子小猫','动物',`
..KK........KK..
..KOK......KOK..
..KPOKKKKKKOPK..
..KPOFOFFOFOPK..
.KOOOOOOOOOOOOK.
.KOOOOOCCOOOOOK.
KOOOOOCCCCOOOOOK
KOOOKOCCCCOKOOOK
KOOOKCCCCCCKOOOK
KOPPCCCKKCCCPPOK
.KCCCKCKKCKCCCK.
..KKCCKCCKCCKK..
....KKKKKKKK....
`)

add('bunny','粉耳奶兔','动物',`
...KK....KK...
..KIIK..KIIK..
..KIPK..KPIK..
..KIPK..KPIK..
..KIPK..KPIK..
..KIIKKKKIIK..
.KIIIIIIIIIIK.
KIIIIIIIIIIIIK
KIIIKIIIIKIIIK
KIIIKIIIIKIIIK
KIPPIIPPIIPPIK
.KIIIKIIKIIIK.
..KKIIKKIIKK..
....KKKKKK....
`)

add('bear','可可熊','动物',`
..KKK....KKK..
.KDDDK..KDDDK.
KDPWWKKKKWWPDK
KDWDDDDDDDDWDK
.KDDDDDDDDDDK.
.KDDDDDDDDDDK.
KDDDKDDDDKDDDK
KDDDKWCCWKDDDK
KDPPWCKKCWPPDK
KDDDWCCCCWDDDK
.KDDDWWWWDDDK.
..KKDDDDDDKK..
....KKKKKK....
`)

add('whale','泡泡鲸','动物',`
.......T..T.........
........TT.....I....
.....T..T.....T.T...
.......T.......T....
.....KKKKK..........
...KKETTTTK.........
..KETTTTTTTK....KK.K
.KETTTTTTTTTK..KTTTK
.KTTTTTTTTTTK...KTK.
KTTTKTTTTTTTTKKKTTK.
KTTTKTTTTBBTTTTTTK..
KTPPTTTTBBTTTTTTK...
.KCCCCCCTTTTCCCK....
..KKCCCCCCCCCKK.....
....KKKKKKKKK.......
`)

add('berry','草莓果冻','植物',`
......M.......
..MMM.M..MMM..
...MGMMMGGM...
..KMMGGGGMMK..
.KRRMGMMGMRRK.
KRPPRMRRMRRRRK
KRPYRRRYRRRYRK
KRRRRRRRRRRRHK
KRYRRRYRRRYRHK
.KRRRRRRRRRHK.
..KRYRRRYRHK..
..KRRRRRRHHK..
...KKRYRHHK...
.....KKKK.....
`)

add('sunny','太阳花','植物',`
......FF......
...FFFYYFFF...
..FYYFYYFYYF..
..FYYYYYYYYF..
.FYYDDDDDDYYF.
FYYDWWWWWWDYYF
FYYDWKWWKWDYYF
.FYDWKWWKWDYF.
.FYDWWKKWWDYF.
FYYDWWWWWWDYYF
FYYYDDDDDDYYYF
.FYYYYYYYYYYF.
..FYYFYYFYYF..
...FFMGGMFF...
.MMM.MGGM.....
.MGGM.MGMMGGM.
..MGGMGMGGGM..
...MMMGMMMM...
.....MGM......
`)

add('cactus','仙人掌先生','植物',`
......PP.......
.....PHP.......
....MMMMM......
...MJGGGGM.....
...MJGGGGM..MM.
.MMGMGGGGM.MJGM
MJGMGGGGGM.MGGM
MGGMGKGKGM.MGGM
MGGMGKGKGMMGGGM
.MGGGGGGGGGGGM.
..MMMGGGGMMMM..
....MGGGGM.....
..DDDDDDDDDD...
..DOWOWOWOOD...
..DDDDDDDDDD...
...DOOOFFFD....
...DOFOFFFD....
....DDDDDD.....
`)

add('cherry','双生樱桃','植物',`
.........MMM.GGGGM..
........MGMGMGGGGM..
.......MGMMGMGGGM...
......MGM..MGMMM....
.....MGM....MGM.....
.....MM.....MGM.....
...KKKKK.....MM.....
..KRRRRRK...KKKKK...
.KRPPRRRHK.KRRRRRK..
.KRPRRRRHHKRPPRRRHK.
.KRRRRRRHHKRPRRRRHHK
.KRRRRRHHHKRRRRRRHHK
..KRRRHHHK.KRRRRHHHK
...KKKKKK...KRRHHHK.
.............KKKKK..
`)

add('tree','圣诞小树','节日',`
........Y........
.......YYY.......
......YYYYY......
.......YYY.......
.......MGM.......
......MJGGM......
.....MJGRRGM.....
....MGGGRRGGM....
...MGYYGGGGGGM...
...MMYYGGGBBMM...
....MGGGGGBBM....
...MGGPPGGGGGM...
..MJGGPPGGGYGGM..
.MJJGGGGGGYYGGGM.
.MMMGGGBGGGGGMMM.
..MGGGGBGGGGGRM..
.MJGYGGGGPPGGRGM.
MJGYYGGGGPPGGGGGM
MMMMMMMMMMMMMMMMM
......KDDDK......
......KDDDK......
.....KKKKKKK.....
`)

add('lantern','如意灯笼','节日',`
.......D.......
....DDDDDDD....
....DYYYYYD....
...KRRRRRRRK...
..KRFFRRRFFRK..
.KRFRRRRPRRFRK.
.KRFRRRYRRRFRK.
KRFRRRYCYRRRFRK
KRFRRYCCCYRRFRK
KRFRRRYCYRRRFRK
.KRFRRRYRRRFRK.
.KRFRRRRRRRFRK.
..KRFFRRRFFRK..
...KRRRRRRRK...
....DYYYYYD....
....DDDDDDD....
.......Y.......
......RFR......
......RFR......
......R.R......
`)

add('pumpkin','南瓜灯','节日',`
........MMG......
.......MGG.......
.......MM........
...KKKKKKKKKKK...
..KOFFOOYOOFFOK..
.KOYOOOYOOOOOOOK.
.KOOOKOOOOOKOOOK.
KOOOKKKOOOKKKOOOK
KOOOOOOOKOOOOOOOK
KOFOKOOOOOOOKOFOK
KOFOKKOKKKOKKOFOK
.KFOOKKKKKKKOOFK.
.KFFOOOOOOOOOFFK.
..KFFOOFFFOOFFK..
...KKKKKKKKKKK...
`)

add('gift','星光礼物','节日',`
...KKK....KKK...
..KYYFK..KFYYK..
..KYKKFKKFKKYK..
..KFYYFYYFYYFK..
...KKKKKKKKKK...
.KKKKKKKKKKKKKK.
KPPPPRFYYFRRRRRK
KPRRRRFYYFRRRRHK
KKKKKKFYYFKKKKKK
.KRPPRFYYFRRRHK.
.KRPRRFYYFRRRHK.
.KRRRRFYYFRRRHK.
.KRRRRFYYFRRRHK.
.KRHHHFYYFHHHHK.
..KKKKKKKKKKKK..
`)

add('girl','樱桃女孩','头像',`
....KKKKKK......
..KKDDDDDDKK.RR.
.KDDDDDDDDDDKRHR
.KDDDDDDDDDDRRHR
KDDDDDDDDDDRRRHK
KDDDWDWWDDDDKKDK
KDDWWWWWWDWWDDDK
KDDWWWWWWWWWWDDK
KDWWKWWWWWWKWWDK
KDWWKWWWWWWKWWDK
KDPPWWWKKWWWPPDK
KDDWWWWWWWWWWDDK
.KDDKKWWWWKKDDK.
..KKPRKKKKRPKK..
...KPPPIIPPPK...
..KRPPPIIPPPRK..
`)

add('astronaut','星际探险家','头像',`
....KKKKKKKK....
...KIIIIIIIIK...
..KIINNNNNNIIK..
.KIIKKKKKKKKIIK.
.KIKETBBBBBBKIK.
KKKETTBBBBBBBKKK
KRKITBBBBBBBBKRK
KRKBBBBBBBBBBKRK
KRKBBIBBBBIBBKRK
KRKBBIBBBBIBBKRK
KKKBBBBIIBBBBKKK
.KIKBBBBBBBBKIK.
.KIIKKKKKKKKIIK.
..KINNNNNNNNIK..
...KIIIIIIIIK...
....KKKKKKKK....
`)

add('captain','海风少年','头像',`
......KKKK......
....KKBBBBKK....
...KBBBIIBBBK...
..KBBBIYYIBBBK..
.KBBBBBIIBBBBBK.
.KKKKKKKKKKKKKK.
KBBBIIBBBBBBBBDK
KKKKKKKKKKKDDDDK
KDDWWWWWWWWDDDDK
KDWWKWWWWWWKWWDK
KDWWKWWWWWWKWWDK
.KPPWWWKKWWWPPK.
..KKWWWWWWWWKK..
....KKWWWWKK....
...KBIKKKKIBK...
..KBBBIYYIBBBK..
`)

add('robot','机器小豆','头像',`
.......RR.......
.......RR.......
.......KK.......
...KKKKKKKKKK...
..KIEETTTTTTTK..
..KEETTTTTTTTK..
.KKTTKKKKKKTTKK.
KBTKKBBBBBBKKTBK
KBTKBIIBBIIBKTBK
KBTKBIIBBIIBKTBK
KBTKBBBBBBBBKTBK
.KKTKKKKKKKKTKK.
..KTPPTTTTPPTK..
..KTTTKKKKTTTK..
...KKTTTTTTKK...
.....KKKKKK.....
`)

// 给手写字母加彩边和亮部，保留厚实的像素轮廓。
function letter(ch, strokes, outline, fill, highlight) {
  const mask = strokes.split('/')
  const width = mask[0].length + 4
  const rows = Array.from({length: mask.length+4}, () => Array(width).fill('.'))
  for (let y=0; y<mask.length; y++) for (let x=0; x<mask[y].length; x++) {
    if (mask[y][x] !== '1') continue
    const left = mask[y][x-1] !== '1'
    const top = !mask[y-1] || mask[y-1][x] !== '1'
    rows[y+2][x+2] = left || top ? highlight : fill
    for (const [dx,dy] of [[0,1],[0,-1],[-1,0],[1,0],[1,1]]) {
      if (rows[y+2+dy][x+2+dx] === '.') rows[y+2+dy][x+2+dx] = outline
    }
  }
  rows[0][1] = rows[1][0] = rows[1][1] = rows[1][2] = rows[2][1] = 'Y'
  add('letter-'+ch.toLowerCase(), '泡泡字母 '+ch, '字母', rows.map(row => row.join('')).join('\n'))
}

letter('A','0001111000/0011111100/0111111110/0111001110/1110000111/1110000111/1111111111/1111111111/1110000111/1110000111/1110000111','H','R','P')
letter('B','1111111100/1111111110/1110000111/1110000111/1111111110/1111111100/1111111110/1110000111/1110000111/1111111110/1111111100','B','T','E')
letter('C','0011111100/0111111110/1111111111/1110000111/1110000000/1110000000/1110000000/1110000111/1111111111/0111111110/0011111100','V','L','P')
letter('M','11100000111/11110001111/11111011111/11111111111/11101110111/11100100111/11100000111/11100000111/11100000111/11100000111/11100000111','M','G','J')
