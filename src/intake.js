/* PatchPulse 0.7. Synchronous, local only. Inputs are already decoded UTF-8.
 * Preserve body line endings so evidence offsets refer to the displayed text.
 * Do not keep discarded columns, including source identifiers.
 */
function ppParse(input, format) {
    'use strict';
    if (typeof input !== 'string' || (format !== 'csv' && format !== 'txt')) {
        throw new Error('请选择 UTF-8 编码的 CSV 或 TXT 文件。');
    }
    const source = input.startsWith('\uFEFF') ? input.slice(1) : input;
    const records = [];
    function add(text, vote = null, hours = null, date = '') {
        const n = records.length + 1;
        if (n > 10000) throw new Error('一次最多导入 10,000 条，请拆分文件。');
        // UTF-16 length is an upper bound on the number of code points.
        if (text.length > 20000) {
            let count = 0;
            for (const point of text) {
                if (++count > 20000) throw new Error('第 ' + n + ' 条正文超过 20,000 个字符。');
            }
        }
        records.push({n, text, vote, hours, date});
    }

    if (format === 'txt') {
        const eol = /\r\n|\r|\n/g;
        let start = 0, m;
        while ((m = eol.exec(source))) {
            add(source.slice(start, m.index));
            start = eol.lastIndex;
        }
        if (start < source.length) add(source.slice(start));
        return records;
    }

    const names = new Map();
    function define(key, unit, list) {
        for (const name of list) names.set(name, {key, unit});
    }
    define('text', '', ['review','text','评论','评测','评论内容','评测正文','内容']);
    define('vote', '', ['voted_up','recommended','recommend','vote','推荐','是否推荐','推荐票']);
    define('hours', 'minutes', ['playtime_at_review','minutes','分钟','发评时长（分钟）','发评时长(分钟)']);
    define('hours', 'hours', ['hours','小时','发评时长（小时）','发评时长(小时)']);
    define('date', 'unix', ['timestamp_created','创建时间戳']);
    define('date', 'iso', ['date','日期','创建日期','发布日期','创建时间','日期 utc']);
    const labels = {text:'正文', vote:'推荐票', hours:'发评时长', date:'日期'};
    const columns = new Map(), seen = new Set();

    function utcDate(value, unit) {
        // Steam's timestamp_created is Unix seconds, never milliseconds.
        if (unit === 'unix' && /^\d{1,10}$/.test(value)) {
            return new Date(Number(value) * 1000).toISOString().slice(0, 10);
        }
        const m = /^(\d{4}-\d\d-\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d:?\d\d)?)?$/i.exec(value);
        if (!m || m[1].startsWith('0000')) return null;
        const midnight = new Date(m[1] + 'T00:00:00Z');
        if (!Number.isFinite(+midnight) || midnight.toISOString().slice(0, 10) !== m[1]) return null;
        if (m[2] == null) return m[1];
        if (+m[2] > 23 || +m[3] > 59 || +m[4] > 59) return null;
        const zone = m[6] || 'Z';
        let minutes = 0;
        if (zone.length > 1) {
            const h = +zone.slice(1, 3), mm = +zone.slice(-2);
            if (h > 14 || mm > 59 || (h === 14 && mm !== 0)) return null;
            minutes = (zone[0] === '+' ? 1 : -1) * (h * 60 + mm);
        }
        const date = new Date(+midnight + ((+m[2] * 60 + +m[3] - minutes) * 60 + Number(m[4] || 0)) * 1000);
        return date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999 ? date.toISOString().slice(0, 10) : null;
    }

    const positive = new Set(['true','1','yes','y','positive','recommended','推荐','好评','是']);
    const negative = new Set(['false','0','no','n','negative','not recommended','不推荐','差评','否']);
    let line = 1, startLine = 1, column = 1, width = 0, header = true;
    function fail(msg) {
        const location = header ? 'CSV 表头' : '第 ' + (records.length + 1) + ' 条';
        throw new Error(location + '（起始行 ' + startLine + '，第 ' + column + ' 列）' + msg);
    }

    function accept(value, row) {
        if (header) {
            const field = names.get(value.trim().toLowerCase());
            if (!field) return;
            if (seen.has(field.key)) fail(labels[field.key] + '列重复，请只保留一列。');
            seen.add(field.key);
            columns.set(column, field);
            return;
        }
        const field = columns.get(column);
        if (!field) return;
        if (field.key === 'text') {
            row.text = value;
            return;
        }
        const v = value.trim();
        if (!v) return;
        if (field.key === 'vote') {
            if (positive.has(v.toLowerCase())) row.vote = true;
            else if (negative.has(v.toLowerCase())) row.vote = false;
            else fail('推荐票无法识别，请填 true、false、1、0、推荐或不推荐。');
        } else if (field.key === 'hours') {
            if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(v) || !Number.isFinite(Number(v))) {
                fail('发评时长应为非负数，单位按表头填写。');
            }
            row.hours = Number(v) / (field.unit === 'minutes' ? 60 : 1);
        } else {
            row.date = utcDate(v, field.unit);
            if (!row.date) fail('日期无效。日期用 YYYY-MM-DD，timestamp_created 用 Unix 秒。');
        }
    }

    // Scan one field at a time. A quoted empty field is distinct from a blank record.
    let pos = 0;
    const delimiter = /[,"\r\n]/g;
    function atBreak() {
        return source[pos] === '\r' || source[pos] === '\n';
    }
    function consumeBreak() {
        if (source[pos] === '\r' && source[pos + 1] === '\n') pos++;
        pos++;
        line++;
    }
    while (pos < source.length) {
        startLine = line;
        column = 1;
        if (!header && atBreak()) {
            add('');
            consumeBreak();
            continue;
        }
        const row = {};
        for (;;) {
            if (!header && column > width) fail('列数超过表头，请检查逗号和双引号。');
            let value;
            if (source[pos] === '"') {
                const start = ++pos;
                for (;;) {
                    const quote = source.indexOf('"', pos);
                    if (quote === -1) fail('双引号没有闭合。');
                    pos = quote + 1;
                    if (source[pos] !== '"') break;
                    pos++;
                }
                const body = source.slice(start, pos - 1);
                const breaks = body.match(/\r\n|\r|\n/g);
                if (breaks) line += breaks.length;
                if (pos < source.length && !atBreak() && source[pos] !== ',') {
                    fail('闭合双引号后应为逗号或换行。');
                }
                value = body.replace(/""/g, '"');
            } else {
                const start = pos;
                delimiter.lastIndex = pos;
                const end = delimiter.exec(source);
                pos = end ? end.index : source.length;
                if (source[pos] === '"') fail('字段中的双引号需要按 CSV 格式转义。');
                value = source.slice(start, pos);
            }
            accept(value, row);
            if (source[pos] !== ',') break;
            pos++;
            column++;
        }
        if (header) {
            width = column;
            if (!seen.has('text')) fail('缺少正文列，请使用 review、text、评论或评测。');
            header = false;
        } else {
            if (column !== width) fail('列数少于表头，请补齐空列。');
            add(row.text, row.vote, row.hours, row.date);
        }
        if (pos < source.length) consumeBreak();
    }
    if (header) throw new Error('CSV 为空，请提供表头和正文列。');
    return records;
}

/* Return CSV without BOM. Quote every field, including the header. */
function ppCsv(rows) {
    'use strict';
    function encode(value) {
        let v = value == null ? '' : String(value);
        // Keep spreadsheet formula triggers inert even behind spaces or invisible controls.
        if (/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(v) || /^[\t\r\n]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
    }
    return rows.map(row => Array.from(row, encode).join(',')).join('\r\n');
}
if(typeof module==="object") module.exports={ppParse,ppCsv};
