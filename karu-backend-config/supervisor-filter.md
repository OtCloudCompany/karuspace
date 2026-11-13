# Supervisor search filter and "By Supervisor" browse — DSpace 10 backend

The Angular theme already carries the labels ("Supervisor", "By Supervisor"); the backend
does not yet index `dc.contributor.advisor`. Apply the two changes below on the DSpace
server (`[dspace]` = the DSpace install directory, e.g. /dspace), then reindex.

## 1. Search filter / sidebar facet — `[dspace]/config/spring/api/discovery.xml`

Add this bean (next to the other `searchFilter...` beans, e.g. after `searchFilterAuthor`):

```xml
<bean id="searchFilterSupervisor" class="org.dspace.discovery.configuration.DiscoverySearchFilterFacet">
    <property name="indexFieldName" value="supervisor"/>
    <property name="metadataFields">
        <list>
            <value>dc.contributor.advisor</value>
        </list>
    </property>
    <property name="facetLimit" value="10"/>
    <property name="sortOrderSidebar" value="COUNT"/>
    <property name="sortOrderFilterPage" value="COUNT"/>
    <property name="isOpenByDefault" value="false"/>
    <property name="pageSize" value="10"/>
    <property name="exposeMinAndMaxValue" value="false"/>
</bean>
```

Then reference it in **both** lists of the `defaultConfiguration` bean, and of
`homepageConfiguration` if you want it on the home page search too:

```xml
<property name="sidebarFacets">
    <list>
        <ref bean="searchFilterAuthor" />
        <ref bean="searchFilterSupervisor" />   <!-- add -->
        ...
<property name="searchFilters">
    <list>
        <ref bean="searchFilterTitle" />
        <ref bean="searchFilterAuthor" />
        <ref bean="searchFilterSupervisor" />   <!-- add -->
        ...
```

## 2. "By Supervisor" browse index — `[dspace]/config/local.cfg`

The current browse indexes are 1–5 (dateissued, author, title, subject, coar_types_sentence).
Add the 6th, and make supervisor names on item pages link to it:

```
webui.browse.index.6 = supervisor:metadata:dc.contributor.advisor:text
webui.browse.link.3 = supervisor:dc.contributor.advisor
```
(Use the next free number for `webui.browse.link.N` if 3 is already taken — check with
`grep -n "webui.browse.link" [dspace]/config/dspace.cfg [dspace]/config/local.cfg`.)

Optional: the existing **author** browse index is `dc.contributor.*`, so supervisors are
currently also listed under "By Author". To keep authors and supervisors separate, override it:
```
webui.browse.index.2 = author:metadata:dc.contributor.author,dc.creator:text
```

## 3. Restart and reindex

```bash
sudo systemctl restart tomcat10        # or your Tomcat/DSpace service name
[dspace]/bin/dspace index-discovery -b  # full rebuild so existing items get the new fields
```

## 4. Check

- `https://karuspace.karu.ac.ke/server/api/discover/facets` lists `supervisor`
- `https://karuspace.karu.ac.ke/server/api/discover/browses` lists `supervisor`
- In the UI: Search sidebar shows a **Supervisor** filter with counts; the
  "Explore Repository" menu shows **By Supervisor** (the menu is built from the browse
  indexes automatically, no frontend change needed).
