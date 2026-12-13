const { isPost, isReady, publicEssay, publishedTime } = require("./lib/posts");

module.exports = function (eleventyConfig) {
  require("./lib/figure-provenance").validateFigures();
  eleventyConfig.addPassthroughCopy({ "src/THIRD-PARTY-NOTICES.txt": "THIRD-PARTY-NOTICES.txt" });
  eleventyConfig.addPassthroughCopy({ "node_modules/katex/LICENSE": "css/KATEX-LICENSE.txt" });
  eleventyConfig.setLibrary("md", require("./lib/markdown").markdown());
  eleventyConfig.addCollection("publishedPosts", collection => {
    const posts = collection.getFilteredByTag("posts").filter(post => isReady(post.data));
    const urls = new Set();
    for (const post of posts) {
      if (urls.has(post.url)) throw new Error(`Duplicate blog URL: ${post.url}`);
      urls.add(post.url);
    }
    return posts.sort((a, b) => publishedTime(b.data.publishedDate) - publishedTime(a.data.publishedDate)
      || a.inputPath.localeCompare(b.inputPath));
  });
  eleventyConfig.addPassthroughCopy("./src/css/");
  let previousPages = new Set();
  eleventyConfig.on("eleventy.after", ({ dir, results }) => {
    const pages = new Set(results.map(result => result.outputPath).filter(Boolean));
    for (const page of previousPages) {
      if (!pages.has(page)) require("node:fs").rmSync(page, { force: true });
    }
    previousPages = pages;
    require("./lib/assets").publishAssets(dir.output);
  });
  eleventyConfig.addWatchTarget("./src/files/");
  eleventyConfig.addPassthroughCopy("./src/js/");
  eleventyConfig.addPassthroughCopy({ "node_modules/katex/dist/katex.min.css": "css/katex.min.css" });
  eleventyConfig.addPassthroughCopy({ "node_modules/katex/dist/fonts": "css/fonts" });
  eleventyConfig.addWatchTarget("./src/css/");

  eleventyConfig.addGlobalData("posthog", {
    projectToken: process.env.POSTHOG_PROJECT_TOKEN,
    host: process.env.POSTHOG_HOST,
  });

  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);
  eleventyConfig.addPreprocessor("public essay boundary", "md", (data, content) => {
    if (isPost(data)) return publicEssay(content);
  });

  return {
    dir: {
      input: "src",
      output: process.env.SITE_OUTPUT || "public",
    },
  };
};
