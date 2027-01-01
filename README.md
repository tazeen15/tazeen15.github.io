# Tazeen Sayed: portfolio

My portfolio as a storage and HPE SimpliVity support engineer.

**Live site:** https://tazeen15.github.io

## The 3PAR fault demo

The main feature is an interactive model of a small storage network: one ESXi host, two Brocade fabrics and a two-node HPE 3PAR array. You can pull a cable, break the zoning or fail a node, and see:

- which of the four paths survive, and whether the VM keeps running
- what the host would show
- the commands used to find the fault and prove the fix

It includes 3PAR Persistent Ports: when a node fails, its port identities move to the partner node, so the host can look healthy while the array is not.

It is a simplified teaching model. It contains no customer data and does not connect to real equipment.

## Files

| Path                 | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| `index.html`         | Page content                                        |
| `css/styles.css`     | All styles, with light and dark themes              |
| `js/storage-demo.js` | The 3PAR fault demo                                 |
| `js/main.js`         | Theme switch, menu, scroll effects and contact form |
| `js/theme.js`        | Sets the saved theme before the page is drawn       |
| `images/`, `fonts/`  | Photo and fonts                                     |

It is plain HTML, CSS and JavaScript, with no framework or build step. To run it, open `index.html` in a browser.

## Credits

- Visual style based on the [Folio](https://themewagon.com/themes/folio-html/) template by Laurent Begey
- Built with help from Claude, an AI assistant by Anthropic
- Licences are in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md)

This is a personal project. It is not affiliated with or endorsed by Hewlett Packard Enterprise.
