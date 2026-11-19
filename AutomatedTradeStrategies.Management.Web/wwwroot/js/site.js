// Please see documentation at https://learn.microsoft.com/aspnet/core/client-side/bundling-and-minification
// for details on configuring this project to bundle and minify static web assets.

const Defaults = {
    grid: {
        defaultGridHeight: '500px',
        defaultPageSize: 5,
        layout: 'fitColumns',
        editColumnWidth: 60,
        editColumnElement: `<i class='bi bi-pencil'></i>`,
        // options are merged over the defaults (e.g. { pagination: false }).
        buildGrid: (sel, c, url, options = {}) => {
            return new Tabulator(sel, {
                layout: Defaults.grid.layout,
                height: Defaults.grid.defaultGridHeight,
                ajaxConfig: 'GET',
                ajaxURL: url,
                pagination: true,
                paginationSize: Defaults.grid.defaultPageSize,
                columns: c,
                ...options
            });
        },
        // dest is either a URL prefix (navigates to dest/{value}) or a function called with the row's data.
        buildEditColumn: (f, dest) => {
            return {
                title: '',
                field: f,
                hozAlign: 'center',
                width: Defaults.grid.editColumnWidth,
                headerSort: false,
                formatter: () => `<button type='button' class='btn btn-sm btn-outline-primary' title='Edit'>${Defaults.grid.editColumnElement}</button>`,
                cellClick: (e, cell) => {
                    if (typeof dest === 'function') {
                        dest(cell.getRow().getData());
                        return;
                    }
                    const id = cell.getValue();
                    window.location.href = `${dest}/${id}`;        
                }
            };
        },
        expanderIcon: (expanded) => `<i class='bi bi-chevron-${expanded ? 'down' : 'right'}'></i>`,
        expanderColumn: (hasChildren, isExpanded, toggle) => ({
            title: '',
            hozAlign: 'center',
            width: Defaults.grid.editColumnWidth,
            headerSort: false,
            formatter: (cell) => hasChildren(cell.getRow().getData()) ? Defaults.grid.expanderIcon(isExpanded(cell.getRow().getData())) : '',
            cellClick: (e, cell) => {
                const row = cell.getRow();
                if (!hasChildren(row.getData())) return;
                toggle(row.getData());
                row.reformat();
            }
        }),
        percentFormatter: (cell) => `${(cell.getValue() * 100).toFixed(1)}%`,
        toggleExpanded: (set, id) => {
            if (set.has(id)) set.delete(id); 
            else set.add(id);
        },
    },
    // 24-hour window times as an hour (00-23) and minute (00-59) pair. Seconds are always 00.
    // Each field is { id, label, value, name, className, dataset }; one input group is returned per field, in order.
    // Options apply to every field: size ('input-group-sm' or ''), and className for the hidden value input.
    // The value is held in a hidden input as HHmmss (e.g. 083000), the format the server stores. Blank means no time.
    // Choosing only an hour or only a minute fills the other with 00. The hidden input's change is driven by the selects,
    // so a value set from code must be applied with the group's windowTimeSync().
    buildTimeWindowInputs: (fields, options = {}) => {
        const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
        const minutes = Array.from({ length: 60 }, (_, m) => String(m).padStart(2, '0'));
        const normalize = (value) => {
            const digits = String(value ?? '').trim();
            return digits === '' ? '' : digits.padStart(6, '0');
        };
        const select = (id, values, label, selectClass) => {
            const element = document.createElement('select');
            element.id = id;
            element.className = selectClass;
            element.style.width = '4.5rem';
            element.setAttribute('aria-label', label);
            element.add(new Option('--', ''));
            for (const value of values) element.add(new Option(value, value));
            return element;
        };

        return fields.map((field) => {
            const { id, label = null, value = '', name = null, dataset = {} } = field;
            const className = field.className ?? options.className ?? '';
            const size = options.size ?? '';
            const selectClass = size ? 'form-select form-select-sm' : 'form-select';

            const group = document.createElement('div');
            group.className = `input-group ${size}`.trim();
            // .input-group is full width by default; size the picker to its contents so start and end sit side by side.
            group.style.width = 'auto';
            group.dataset.windowTime = '';

            const hidden = document.createElement('input');
            hidden.type = 'hidden';
            hidden.id = id;
            if (name) hidden.name = name;
            hidden.className = className;
            Object.assign(hidden.dataset, dataset);
            hidden.value = normalize(value);

            const caption = label ?? name ?? 'Window';
            const hour = select(`${id}-hour`, hours, `${caption} hour`, selectClass);
            const minute = select(`${id}-minute`, minutes, `${caption} minute`, selectClass);
            const colon = document.createElement('span');
            colon.className = 'input-group-text';
            colon.textContent = ':';

            if (label) {
                const labelElement = document.createElement('label');
                labelElement.className = 'input-group-text';
                labelElement.htmlFor = hour.id;
                labelElement.textContent = label;
                group.append(labelElement);
            }
            group.append(hidden, hour, colon, minute);

            // Hidden value -> selects, for a value set from outside the picker.
            group.windowTimeSync = () => {
                const digits = normalize(hidden.value);
                hour.value = digits.slice(0, 2);
                minute.value = digits.slice(2, 4);
            };
            // Selects -> hidden value.
            const pick = () => {
                if (!hour.value && !minute.value) {
                    hidden.value = '';
                    return;
                }
                hour.value ||= '00';
                minute.value ||= '00';
                hidden.value = `${hour.value}${minute.value}00`;
            };
            hour.addEventListener('change', pick);
            minute.addEventListener('change', pick);

            group.windowTimeSync();
            return group;
        });
    },
    // Escapes text for use inside HTML element content or attribute values.
    escapeHtml: (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
};