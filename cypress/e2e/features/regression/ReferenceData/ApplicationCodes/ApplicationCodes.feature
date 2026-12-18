@ARCPOC-2006
Feature: Application codes

    @regression @referencedata @applicationcodes @ARCPOC-2020
    Scenario Outline: Verify Application Code search functionality
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Application codes"
        Then User Sees Title of Page Contains "Application codes"
        And User Verify The Page Path Matches "^/reference-data/application-codes$"
        And User Sees Page Heading "Application codes"
        And User Should See The Textbox "Code"
        And User Should See The Textbox "Title"
        And User Should See The Date Field "Active on"
        And User Verifies The Date field "Active on" Has Value "today"
        # Verify that the active date is required.
        When User Clears The Date Field "Active on"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Enter day, month and year"
        # Verify validation for an invalid date and values that exceed the code and title length limits.
        Then User Enters "<ExceedingLengthCode>" Into The "Code" Textbox
        And User Highlights And Replaces The Text In Text Input "Title" With "<MaxLengthTitle>X"
        When User Set Date Field "Active on" To "<InvalidDate>"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Enter a valid date"
        And User Sees Field Error "Code must be 10 characters or fewer" For "Code"
        And User Sees Field Error "Title must be 500 characters or fewer" For "Title"
        And User Verifies The "Title" Textbox Has Value "<MaxLengthTitle>X"
        # Apply both length limits on a valid search with no matching records.
        When User Clicks On The "Clear search" Button
        Then User Enters "<UnmatchedCode>" Into The "Code" Textbox
        And User Highlights And Replaces The Text In Text Input "Title" With "<MaxLengthTitle>"
        When User Clicks On The "Search" Button
        Then User See "No application codes found. Try different filters." On The Page
        And User Should Not See The Table "Application codes"
        # Verify that searching by code returns the matching application code.
        When User Clicks On The "Clear search" Button
        Then User Enters "<Code>" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Code   | Title   | Fee |
            | <Code> | <Title> | Yes |
        # Verify that searching by code, title and active date returns the matching application code.
        When User Clicks On The "Clear search" Button
        Then User Enters "<Code>" Into The "Code" Textbox
        And User Enters "<Title>" Into The "Title" Textbox
        When User Set Date Field "Active on" To "<ValidDate>"
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Code   | Title   | Fee |
            | <Code> | <Title> | Yes |
        # Verify that searching before the application code was active returns no matching records.
        When User Set Date Field "Active on" To "<BeforeActiveDate>"
        And User Clicks On The "Search" Button
        Then User See "No application codes found. Try different filters." On The Page
        And User Should Not See The Table "Application codes"
        # Verify that clearing the search resets the filters and results.
        When User Clicks On The "Clear search" Button
        Then User Verifies The Date field "Active on" Has Value "today"
        And User Verifies The "Code" Textbox Is Empty
        And User Verifies The "Title" Textbox Is Empty
        And User Should Not See The Table "Application codes"
        Then User Enters "<Title>" Into The "Title" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Code   | Title   | Fee |
            | <Code> | <Title> | Yes |
        And User Checks Accessibility Of The Current Page
        Examples:
            | ExceedingLengthCode | MaxLengthTitle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | UnmatchedCode | Code    | Title                                      | InvalidDate | ValidDate  | BeforeActiveDate |
            | 12345678901         | 01234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789 | 1234567890    | RE99003 | Rights of Entry Warrant - Food Safety Regs | 31/02/2025  | 01/01/2025 | 01/01/2015       |

    @regression @referencedata @applicationcodes @ARCPOC-2020
    Scenario: Verify Application Code sorting behaviour
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Application codes"
        Then User Sees Title of Page Contains "Application codes"
        And User Verify The Page Path Matches "^/reference-data/application-codes$"
        And User Sees Page Heading "Application codes"
        When User Clicks On The "Search" Button
        Then User Should See The Table "Application codes"
        # Verify the default sort order
        And User Should See Table "Application codes" Header "Code" Has Sort Order "ascending"
        And User Should See Table "Application codes" Header "Title" Has Sort Order "none"
        And User Should See Table "Application codes" Header "Fee" Has Sort Order "none"
        And User Should See Table "Application codes" Header "Actions" Is Not Sortable
        # Verify sorting and pagination persist when navigating away and back
        When User Clicks On Table Header "Code" In Table "Application codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Application codes" Header "Code" Has Sort Order "descending"
        When User Goes To Next Page
        Then User Should See The Button "Search" Is Enabled
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        And User Should See Table "Application codes" Has Rows
        Then User Clicks On The Link Using Exact Text Match "Standard applicants"
        And User Clicks On The Link Using Exact Text Match "Application codes"
        Then User Should See Table "Application codes" Header "Code" Has Sort Order "descending"
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        And User Should See Table "Application codes" Has Rows
        When User Clicks On Table Header "Code" In Table "Application codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Application codes" Header "Code" Has Sort Order "ascending"
        When User Is On First Page
        # Verify sorting by Title in both directions
        When User Clicks On Table Header "Title" In Table "Application codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Application codes" Header "Title" Has Sort Order "ascending"
        And User Should See Table "Application codes" Header "Code" Has Sort Order "none"
        And User Should See Table "Application codes" Has Rows
        When User Clicks On Table Header "Title" In Table "Application codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Application codes" Header "Title" Has Sort Order "descending"
        And User Should See Table "Application codes" Has Rows
        # Verify Fee sorting in both directions
        When User Clicks On Table Header "Fee" In Table "Application codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Application codes" Header "Fee" Has Sort Order "ascending"
        And User Should See Table "Application codes" Header "Title" Has Sort Order "none"
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Fee |
            | No  |
        When User Clicks On Table Header "Fee" In Table "Application codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Application codes" Header "Fee" Has Sort Order "descending"
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Fee |
            | Yes |

    @regression @referencedata @applicationcodes @ARCPOC-2006 @tp
    Scenario: View an Application Code in read-only mode
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        And User Clicks On The Link Using Exact Text Match "Application codes"
        Then User Sees Title of Page Contains "Application codes"
        And User Verify The Page Path Matches "^/reference-data/application-codes$"
        And User Sees Page Heading "Application codes"
        And User Verifies The Date field "Active on" Has Value "today"
        When User Set Date Field "Active on" To "01/01/2025"
        Then User Enters "RE99003" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Code    | Title                                      | Fee |
            | RE99003 | Rights of Entry Warrant - Food Safety Regs | Yes |
        When User Clicks "View" Button In Row Of Table "Application codes" With:
            | Code    |
            | RE99003 |
        Then User Verify The Page Path Matches "^/reference-data/application-codes/[1-9][0-9]*$"
        And User Verify The Page URL Contains "?date=2025-01-01"
        And User Sees Page Heading "Application code details"
        And User Should See Summary List Row With Key "Code" And Value "RE99003"
        And User Should See Summary List Row With Key "Title" And Value "Rights of Entry Warrant - Food Safety Regs"
        And User Should See Summary List Row With Key "Wording" And Value "Application for a warrant to enter premises"
        And User Should See Summary List Row With Key "Use from" And Value "1 Jan 2016"
        And User Should See Summary List Row With Key "Use to" And Value "—"
        And User Should See Summary List Row With Key "Respondent required" And Value "No"
        And User Should See Summary List Row With Key "Multiple respondents allowed" And Value "No"
        And User See "Fee information for 1 Jan 2025." On The Page
        And User Should See Summary List Under Heading "Standard fee" With Values:
            | Key         | Value                   |
            | Reference   | CO9.1                   |
            | Description | Rights of entry warrant |
            | Amount      | £22.00                  |
        And User Should See Summary List Under Heading "Offsite fee" With Values:
            | Key         | Value                               |
            | Reference   | CO1.1                               |
            | Description | JP perform function away from court |
            | Amount      | £28.00                              |
        And User Checks Accessibility Of The Current Page
        Then User Clicks On The Breadcrumb Link "Application codes"
        Then User Verifies The "Code" Textbox Has Value "RE99003"
        And User Should See Row 1 In Table "Application codes" With Values:
            | Code    | Fee |
            | RE99003 | Yes |
        When User Clicks On The "Clear search" Button
        Then User Verifies The Date field "Active on" Has Value "today"
        Then User Enters "AP99001" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Application codes" With Values:
            | Code    | Fee |
            | AP99001 | No  |
        When User Clicks "View" Button In Row Of Table "Application codes" With:
            | Code    |
            | AP99001 |
        Then User Should See Summary List Row With Key "Fee due" And Value "No"
        And User See "There is no associated fee for this application code on the selected date." On The Page
