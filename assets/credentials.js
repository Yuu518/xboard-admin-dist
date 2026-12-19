const names = {
  vmess: "VMess", vless: "VLESS", trojan: "Trojan", anytls: "AnyTLS",
  hysteria: "Hysteria", hysteria2: "Hysteria 2", shadowsocks: "Shadowsocks",
  ss2022_aes128: "SS2022 AES-128", ss2022_aes256: "SS2022 AES-256",
  ss2022_chacha20: "SS2022 ChaCha20", snell: "Snell", tuic: "TUIC v5",
  tuic4: "TUIC v4", socks: "SOCKS5", http: "HTTP", naive: "Naive", mieru: "Mieru"
}

export function Credentials({runtime, user, node, refresh, menu}) {
  const {React, Dialog, Trigger, Content, Title, Button, useTranslation, request, toast, copy} = runtime
  const h = React.createElement
  const {t} = useTranslation("user", {keyPrefix: "credentials"})
  const [open, setOpen] = React.useState(false)
  const [options, setOptions] = React.useState(null)
  const [protocol, select] = React.useState("vmess")
  const [selected, setSelected] = React.useState("")
  const [values, setValues] = React.useState(null)
  const [action, setAction] = React.useState(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState(false)
  const sequence = React.useRef(0)
  const id = (user || node).id
  const title = t(node ? "server_key" : "title")
  const nodes = options?.nodes.filter(item => item.protocol === protocol) || []
  const nodeId = selected || nodes[0]?.id
  const button = (text, onClick, variant = "outline") =>
    h(Button, {type: "button", size: "sm", variant, onClick, disabled: busy}, text)
  function clear() {
    setAction(null)
    setValues(null)
    setError(false)
  }
  async function load(path, params, done) {
    const current = ++sequence.current
    setBusy(true)
    setError(false)
    try {
      const {data} = await request(path, {id, ...params})
      if (current === sequence.current) done(data)
    } catch {
      if (current === sequence.current) setError(true)
    } finally {
      if (current === sequence.current) setBusy(false)
    }
  }
  function changeOpen(value) {
    sequence.current++
    setOpen(value)
    setBusy(false)
    setOptions(null)
    setSelected("")
    clear()
    if (value) load(node ? "server" : "options", {}, setOptions)
  }
  function reveal() {
    if (values) return setValues(null)
    if (node) load("server", {reveal: true}, data => setValues({server_key: data.server_key}))
    else load("user", {protocol, node_id: nodeId}, setValues)
  }
  function reset() {
    load(node ? "resetServer" : "resetUser", node ? {} : {protocol: action}, () => {
      clear()
      toast.success(t("updated"))
      if (action === "subscription") {
        changeOpen(false)
        refresh()
      }
    })
  }
  function ask(value) {
    clear()
    setAction(value)
  }
  function dropdown(label, value, items, change) {
    return h("label", {className: "grid gap-2 text-sm"}, label,
      h("select", {
        className: "w-full rounded-md border bg-background px-3 py-2",
        disabled: busy, value, onChange: event => {clear(); change(event.target.value)}
      }, items.map(([id, text]) => h("option", {key: id, value: id}, text))))
  }
  function field([key, value]) {
    const label = key === "password" && values.key ? "combined" : key
    return h("div", {key, className: "grid gap-1"},
      h("div", {className: "flex items-center justify-between text-sm"},
        t(label), button(t("copy"), async () => {
          try {
            if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value)
            else if (!await copy(value)) throw new Error()
            toast.success(t("copied"))
          } catch {
            toast.error(t("copyFailed"))
          }
        }, "ghost")),
      h("code", {className: "rounded-md bg-muted p-2 text-xs break-all select-all", style: {overflowWrap: "anywhere", whiteSpace: "normal"}}, value))
  }
  return h(Dialog, {open, onOpenChange: changeOpen},
    h(Trigger, {asChild: true},
      h(Button, {type: "button", size: "sm", variant: menu ? "ghost" : "outline",
        className: menu ? "w-full justify-start px-2 py-1.5 font-normal" : ""}, title)),
    open && h(Content, {className: "max-w-xl", style: {maxHeight: "86vh", overflowY: "auto"}},
      h(Title, null, title),
      h("div", {className: "text-sm text-muted-foreground break-all"}, node?.name || user?.email),
      error && h("div", {role: "alert", className: "text-sm text-destructive"}, t("failed")),
      busy && h("div", {role: "status", className: "text-sm"}, t("loading")),
      options && h(React.Fragment, null,
        node ? h("div", {className: "grid gap-2 text-sm"},
          h("div", null, t("root"), " #", options.root),
          h("div", null, t("affected"), " ", options.nodes.join(", ")),
          h("div", null, t("users"), " ", options.users)
        ) : h(React.Fragment, null,
          dropdown(t("protocol"), protocol, options.protocols.map(key => [key, names[key]]), key => {
            select(key)
            setSelected("")
          }),
          nodes.length > 0 && dropdown(t("node"), nodeId, nodes.map(item => [item.id, item.name + " #" + item.id]), setSelected),
          protocol.startsWith("ss2022_") && !nodes.length && h("div", {className: "text-sm text-muted-foreground"}, t("noNodes"))
        ),
        values && h("div", {className: "grid gap-2"}, Object.entries(values).map(field)),
        action ? h("div", {className: "grid gap-3 rounded-lg border p-4"},
          h("div", {className: "text-sm"}, t(node ? "warnServer" : action === "all" ? "warnAll" : action === "subscription" ? "warnLink" : "warnOne", {name: names[protocol]})),
          h("div", {className: "flex justify-end gap-2"}, button(t("cancel"), clear), button(t("confirm"), reset, "destructive"))
        ) : h("div", {className: "flex flex-wrap gap-2"},
          button(t(values ? "hide" : "show"), reveal, "default"),
          (!node || options.root === id) && button(t(node ? "rotateServer" : "rotate"), () => ask(protocol)),
          !node && button(t("rotateAll"), () => ask("all")),
          !node && refresh && button(t("rotateLink"), () => ask("subscription"))
        )
      )
    )
  )
}
