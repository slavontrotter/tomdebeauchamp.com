# The Ghost of a Flea

A text portrait made from William Blake’s writing. Open [index.html](index.html) directly or run `make serve` and visit [the local preview](http://127.0.0.1:8087/). Everything runs in the browser. There is no build step or external service.

The page opens at reading size. Hover over a fragment or tap it to see the whole cut. Double-click or double-tap it to see the title and, where available, its collection, book, night or chapter. With the page focused, **Enter** identifies the piece at the centre of the screen. Press **Escape** or click outside the popup to close it.

Scroll, swipe or drag to explore. Use the slider, pinch, or press **+** and **−** to zoom. The fit icon or **0** shows the entire portrait. Click or tap a spot on the portrait to read that part of the page. The shuffle icon or **S** cuts fresh pieces at the same zoom and position.

## How the cuts work

[cut.js](cut.js) builds a new 1,008-column, 666-line page on every load and shuffle. Each piece comes from a single passage laid out at a fixed line width. The left and right edges change across three to five lines. A shared edge gives one piece exactly the space taken from its neighbour, even in the middle of a word.

Each piece gets a different ink sampled from the supplied [painting](assets/flea.JPG). [view.js](view.js) uses the ink coverage of each letter to draw the full portrait at subpixel sizes. At intermediate scales it prints the same text on a canvas. At reading sizes the lines are live text. No background photograph is displayed.

The [palette](assets/palette.js) stores colour samples and swatches. To resample a replacement painting, run `node tools/palette.mjs` with ImageMagick installed. To check cuts, source offsets, colours and shuffle behaviour, run `node --test tools/cut.test.mjs`.

## Sources

[assets/blake.js](assets/blake.js) contains over 141,000 words in 109 individually titled poems and sections from William Blake’s public-domain writing. The poem titles follow the selected edition. Spacing, page and line numbers, editorial apparatus, and some headings have been removed or normalised. The selections are intended for collage.

- [Poems, selected by Alice Meynell (1911)](https://www.gutenberg.org/ebooks/79363), including *Poetical Sketches*, *King Edward the Third*, *Songs of Innocence*, *Songs of Experience*, *Tiriel*, and *The Book of Thel*.
- [The Marriage of Heaven and Hell](https://www.gutenberg.org/ebooks/45315).
- [Vala, or The Four Zoas](https://en.wikisource.org/wiki/Vala,_or_The_Four_Zoas), [Milton](https://en.wikisource.org/wiki/The_prophetic_books_of_William_Blake,_Milton), and [Jerusalem](https://en.wikisource.org/wiki/Jerusalem._The_Emanation_of_the_Giant_Albion).
- [America](https://en.wikisource.org/wiki/America_a_Prophecy/A_Prophecy), [Europe](https://en.wikisource.org/wiki/Europe_a_Prophecy/A_Prophecy), [Visions of the Daughters of Albion](https://en.wikisource.org/wiki/Visions_of_the_Daughters_of_Albion), [The Song of Los](https://en.wikisource.org/wiki/The_Song_of_Los), and the books of [Urizen](https://en.wikisource.org/wiki/The_Book_of_Urizen), [Ahania](https://en.wikisource.org/wiki/The_Book_of_Ahania), and [Los](https://en.wikisource.org/wiki/The_Book_of_Los).

William Blake, [*The Ghost of a Flea*](https://artsandculture.google.com/asset/the-ghost-of-a-flea-william-blake/CgHQq6vDGClUyw?hl=en), c. 1819. [Courier Prime](https://github.com/google/fonts/tree/main/ofl/courierprime) is bundled under the [SIL Open Font License](assets/courier-prime-license.txt).

## Publish

In the repository’s **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. [GitHub Pages setup instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-with-a-custom-github-actions-workflow)

The [Pages workflow](.github/workflows/pages.yml) runs on pushes to `main`. It checks the viewer, tests the cut-ups and publishes the HTML, CSS, JavaScript, fonts and font licence. To republish manually, open **Actions → Publish GitHub Pages → Run workflow** and select `main`.

## Connect tomdebeauchamp.com

GitHub Pages will serve the site at `https://tomdebeauchamp.com` and redirect `www.tomdebeauchamp.com` there.

### 1. Verify the domain on GitHub

1. Confirm that **Publish GitHub Pages** succeeded. Sign in to GitHub as `slavontrotter`, open [account Pages settings](https://github.com/settings/pages) and choose **Add a domain**. Enter `tomdebeauchamp.com`.
2. In Porkbun, open **Domain Management** and click **DNS** under `tomdebeauchamp.com`. Check that the domain uses [Porkbun’s nameservers](https://kb.porkbun.com/article/63-how-to-change-dns-records).
3. Choose **Add Record** and select **TXT**. Enter `_github-pages-challenge-slavontrotter` in **Host** and paste the verification value GitHub provides into **Answer/Value**. Click **Add**.
4. Return to GitHub and click **Verify**. Keep the TXT record in Porkbun so the domain stays verified. [GitHub domain verification guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)
5. Open [repository Pages settings](https://github.com/slavontrotter/tomdebeauchamp.com/settings/pages), enter `tomdebeauchamp.com` under **Custom domain** and click **Save**.

### 2. Add the GitHub Pages records in Porkbun

In **Manage DNS Records**, remove any [default parking records](https://kb.porkbun.com/article/54-how-to-use-a-records-to-point-your-domain-at-a-web-host) pointing to `pixie.porkbun.com` for the root or `www`. Keep the verification TXT record and any email records.

Use [Add Record](https://kb.porkbun.com/article/231-how-to-add-dns-records-on-porkbun) once per row for the following [GitHub Pages records](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site#dns-records-for-your-custom-domain). Leave **Host** empty for the root domain and keep the default **TTL**.

| Type | Host | Answer / Value |
| --- | --- | --- |
| A | Leave blank | `185.199.108.153` |
| A | Leave blank | `185.199.109.153` |
| A | Leave blank | `185.199.110.153` |
| A | Leave blank | `185.199.111.153` |
| AAAA | Leave blank | `2606:50c0:8000::153` |
| AAAA | Leave blank | `2606:50c0:8001::153` |
| AAAA | Leave blank | `2606:50c0:8002::153` |
| AAAA | Leave blank | `2606:50c0:8003::153` |
| CNAME | `www` | `slavontrotter.github.io` |

### 3. Verify DNS and enable HTTPS

Check that the results match the table, in any order.

```sh
dig +short tomdebeauchamp.com A
dig +short tomdebeauchamp.com AAAA
dig +short www.tomdebeauchamp.com CNAME
```

When the DNS check passes and GitHub issues the certificate, select **Enforce HTTPS** in the repository’s Pages settings. DNS changes and certificate setup can each take up to 24 hours. Open [the main site](https://tomdebeauchamp.com) and confirm that [the www address](https://www.tomdebeauchamp.com) redirects there. [GitHub HTTPS guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
